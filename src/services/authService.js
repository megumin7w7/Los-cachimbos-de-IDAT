import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { usuarioRepository } from '../repositories/usuarioRepository.js';
import { historialEventosRepository } from '../repositories/historialEventosRepository.js';
import { libroRepository } from '../repositories/libroRepository.js';
import { reservaRepository } from '../repositories/reservaRepository.js';
import { prestamoRepository } from '../repositories/prestamoRepository.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const JWT_EXPIRATION = '7d';
const clienteGoogle = new OAuth2Client();
const ERRORES_RED_GOOGLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EAI_AGAIN',
  'ENETUNREACH',
  'ETIMEDOUT',
]);

function crearSesion(usuario) {
  const usuarioPublico = {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    activo: usuario.activo,
  };
  const token = jwt.sign(
    { id: usuario.id, email: usuario.email, rol: usuario.rol },
    env.JWT_SECRET,
    { expiresIn: JWT_EXPIRATION }
  );
  return { usuario: usuarioPublico, token };
}

function comprobarUsuarioActivo(usuario) {
  if (!usuario.activo) {
    throw new AppError('Usuario inactivo', 401);
  }
}

async function vincularCuentaGoogle(usuario, perfil) {
  if (usuario.google_sub && usuario.google_sub !== perfil.sub) {
    throw new AppError('Esta cuenta ya está vinculada a otra cuenta de Google', 409);
  }
  if (usuario.google_sub === perfil.sub) return usuario;

  const dominio = perfil.email.split('@').pop();
  const correoVerificadoPorGoogle =
    dominio === 'gmail.com' || dominio === 'googlemail.com' || Boolean(perfil.hd);
  if (!correoVerificadoPorGoogle) {
    throw new AppError(
      'Ese correo ya tiene una cuenta. Inicia sesión con tu correo y contraseña.',
      409
    );
  }

  const vinculado = await usuarioRepository.vincularGoogle(usuario.id, perfil.sub);
  if (vinculado) return vinculado;

  const vinculadoPorOtraSolicitud = await usuarioRepository.obtenerPorGoogleSub(perfil.sub);
  if (vinculadoPorOtraSolicitud?.id === usuario.id) return vinculadoPorOtraSolicitud;

  throw new AppError('No se pudo vincular la cuenta de Google. Inténtalo de nuevo.', 409);
}

export const authService = {
  async registro(datos) {
    const { nombre, password, rol = 'usuario' } = datos;
    const email = datos.email.trim().toLowerCase();

    if (await usuarioRepository.emailExiste(email)) {
      throw new AppError('Ya existe un usuario con ese email', 409, { campo: 'email' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const usuario = await usuarioRepository.crear({
      nombre,
      email,
      password_hash,
      rol,
    });

    return crearSesion(usuario);
  },

  async login(email, password) {
    email = email.trim().toLowerCase();
    const usuario = await usuarioRepository.obtenerPorEmail(email);
    if (!usuario) {
      throw new AppError('Credenciales inválidas', 401);
    }

    const valido = await bcrypt.compare(password, usuario.password_hash);
    if (!valido) {
      throw new AppError('Credenciales inválidas', 401);
    }

    comprobarUsuarioActivo(usuario);
    return crearSesion(usuario);
  },

  async iniciarSesionGoogle(credential) {
    if (!env.GOOGLE_CLIENT_ID) {
      throw new AppError('El acceso con Google no está configurado', 503);
    }

    let perfil;
    try {
      const ticket = await clienteGoogle.verifyIdToken({
        idToken: credential,
        audience: env.GOOGLE_CLIENT_ID,
      });
      perfil = ticket.getPayload();
    } catch (error) {
      if (ERRORES_RED_GOOGLE.has(error?.code)) {
        throw new AppError('No se pudo conectar con Google. Inténtalo de nuevo.', 503);
      }
      throw new AppError('La credencial de Google no es válida o ha caducado', 401);
    }

    if (!perfil?.sub || !perfil.email || perfil.email_verified !== true) {
      throw new AppError('Google no devolvió un correo verificado', 401);
    }

    const perfilNormalizado = {
      ...perfil,
      email: perfil.email.trim().toLowerCase(),
      name: (perfil.name || perfil.email.split('@')[0]).trim().slice(0, 200),
    };

    let usuario = await usuarioRepository.obtenerPorGoogleSub(perfilNormalizado.sub);
    if (usuario) {
      comprobarUsuarioActivo(usuario);
      return crearSesion(usuario);
    }

      usuario = await usuarioRepository.obtenerPorEmailGoogle(perfilNormalizado.email);
    if (usuario) {
        comprobarUsuarioActivo(usuario);
      usuario = await vincularCuentaGoogle(usuario, perfilNormalizado);
      return crearSesion(usuario);
    }

    const password_hash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    try {
      usuario = await usuarioRepository.crearConGoogle({
        nombre: perfilNormalizado.name,
        email: perfilNormalizado.email,
        password_hash,
        google_sub: perfilNormalizado.sub,
        rol: 'usuario',
      });
    } catch (error) {
      if (error?.code !== '23505') throw error;
      usuario = await usuarioRepository.obtenerPorGoogleSub(perfilNormalizado.sub);
      if (!usuario) {
        throw new AppError('No se pudo crear la cuenta con Google. Inténtalo de nuevo.', 409);
      }
    }

    if (!usuario) {
      const cuentaExistente = await usuarioRepository.obtenerPorEmailGoogle(
        perfilNormalizado.email
      );
      if (!cuentaExistente) {
        throw new AppError('No se pudo crear la cuenta con Google. Inténtalo de nuevo.', 409);
      }
      usuario = await vincularCuentaGoogle(cuentaExistente, perfilNormalizado);
    }

    comprobarUsuarioActivo(usuario);
    return crearSesion(usuario);
  },

  async obtenerUsuario(id) {
    const usuario = await usuarioRepository.obtenerPorId(id);
    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404);
    }
    return usuario;
  },
};
