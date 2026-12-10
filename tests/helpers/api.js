import request from 'supertest';
import { createApp } from '../../src/app.js';

export const app = createApp();

/**
 * Inicia sesión y devuelve el token JWT.
 * @param {string} email
 * @param {string} password
 */
export async function iniciarSesion(email, password) {
  const respuesta = await request(app).post('/api/auth/login').send({ email, password });
  if (respuesta.status !== 200) {
    throw new Error(`No se pudo iniciar sesión con ${email}: ${respuesta.status}`);
  }
  return respuesta.body.datos.token;
}

/**
 * Cabecera Authorization para Supertest.
 * @param {string} token
 */
export function bearer(token) {
  return `Bearer ${token}`;
}
