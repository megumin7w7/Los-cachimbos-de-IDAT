import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const mockLibro = {
  listar: jest.fn(),
  obtenerPorId: jest.fn(),
  existePorIsbn: jest.fn(),
  crear: jest.fn(),
  actualizar: jest.fn(),
  eliminarLogico: jest.fn(),
};
const mockUsuario = {
  listar: jest.fn(),
  obtenerPorId: jest.fn(),
  obtenerPorEmail: jest.fn(),
  obtenerPorEmailGoogle: jest.fn(),
  obtenerPorGoogleSub: jest.fn(),
  emailExiste: jest.fn(),
  crear: jest.fn(),
  crearConGoogle: jest.fn(),
  vincularGoogle: jest.fn(),
  actualizar: jest.fn(),
  eliminarLogico: jest.fn(),
};
const mockGoogleVerifyIdToken = jest.fn();
const mockReporte = {
  totales: jest.fn(),
  vencidos: jest.fn(),
  masPrestados: jest.fn(),
  usuariosConActividad: jest.fn(),
};

await jest.unstable_mockModule('../../src/repositories/libroRepository.js', () => ({
  libroRepository: mockLibro,
}));
await jest.unstable_mockModule('../../src/repositories/usuarioRepository.js', () => ({
  usuarioRepository: mockUsuario,
}));
await jest.unstable_mockModule('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: mockGoogleVerifyIdToken,
  })),
}));
await jest.unstable_mockModule('../../src/repositories/reporteRepository.js', () => ({
  reporteRepository: mockReporte,
}));
await jest.unstable_mockModule('../../src/repositories/historialEventosRepository.js', () => ({
  historialEventosRepository: {},
}));
await jest.unstable_mockModule('../../src/repositories/reservaRepository.js', () => ({
  reservaRepository: {},
}));
await jest.unstable_mockModule('../../src/repositories/prestamoRepository.js', () => ({
  prestamoRepository: {},
}));

const { libroService } = await import('../../src/services/libroService.js');
const { usuarioService } = await import('../../src/services/usuarioService.js');
const { authService } = await import('../../src/services/authService.js');
const { reporteService } = await import('../../src/services/reporteService.js');
const { AppError } = await import('../../src/utils/AppError.js');
const { env } = await import('../../src/config/env.js');

const LIBRO_ID = '11111111-1111-4111-8111-111111111111';
const USUARIO_ID = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  jest.clearAllMocks();
  env.GOOGLE_CLIENT_ID = 'cliente-google-de-pruebas';
});

describe('libroService con repositorio simulado', () => {
  test('listar delega los filtros y obtenerPorId falla si no existe', async () => {
    mockLibro.listar.mockResolvedValue({ libros: [], total: 0 });
    await expect(libroService.listar({ q: 'potter' })).resolves.toEqual({
      libros: [],
      total: 0,
    });
    expect(mockLibro.listar).toHaveBeenCalledWith({ q: 'potter' });

    mockLibro.obtenerPorId.mockResolvedValue(null);
    await expect(libroService.obtenerPorId(LIBRO_ID)).rejects.toMatchObject({
      codigoEstado: 404,
      message: 'Libro no encontrado',
    });
  });

  test('crear rechaza ISBN duplicado y crea cuando es nuevo', async () => {
    mockLibro.existePorIsbn.mockResolvedValue(true);
    await expect(libroService.crear({ isbn: '9788499999999' })).rejects.toMatchObject({
      codigoEstado: 409,
      detalles: { campo: 'isbn' },
    });

    mockLibro.existePorIsbn.mockResolvedValue(false);
    mockLibro.crear.mockResolvedValue({ id: LIBRO_ID, isbn: '9788499999999' });
    await expect(libroService.crear({ isbn: '9788499999999' })).resolves.toMatchObject({
      id: LIBRO_ID,
    });
  });

  test('actualizar valida existencia, ISBN ajeno y resultado nulo', async () => {
    mockLibro.obtenerPorId.mockResolvedValue(null);
    await expect(libroService.actualizar(LIBRO_ID, {})).rejects.toMatchObject({
      codigoEstado: 404,
    });

    mockLibro.obtenerPorId.mockResolvedValue({ id: LIBRO_ID, isbn: '9780000000001' });
    mockLibro.existePorIsbn.mockResolvedValue(true);
    await expect(
      libroService.actualizar(LIBRO_ID, { isbn: '9780000000002' })
    ).rejects.toMatchObject({ codigoEstado: 409 });

    mockLibro.obtenerPorId.mockResolvedValue({ id: LIBRO_ID, isbn: '9780000000001' });
    mockLibro.existePorIsbn.mockResolvedValue(false);
    mockLibro.actualizar.mockResolvedValue(null);
    await expect(
      libroService.actualizar(LIBRO_ID, { isbn: '9780000000002' })
    ).rejects.toMatchObject({ codigoEstado: 400 });

    mockLibro.actualizar.mockResolvedValue({ id: LIBRO_ID, titulo: 'Nuevo' });
    await expect(
      libroService.actualizar(LIBRO_ID, { titulo: 'Nuevo' })
    ).resolves.toMatchObject({ titulo: 'Nuevo' });
  });

  test('eliminar exige que el libro exista', async () => {
    mockLibro.obtenerPorId.mockResolvedValue(null);
    await expect(libroService.eliminar(LIBRO_ID)).rejects.toMatchObject({
      codigoEstado: 404,
    });

    mockLibro.obtenerPorId.mockResolvedValue({ id: LIBRO_ID });
    mockLibro.eliminarLogico.mockResolvedValue(true);
    await expect(libroService.eliminar(LIBRO_ID)).resolves.toBe(true);
  });
});

describe('usuarioService con repositorio simulado', () => {
  test('crear rechaza email duplicado y contraseña ausente', async () => {
    mockUsuario.emailExiste.mockResolvedValue(true);
    await expect(
      usuarioService.crear({ email: 'a@b.com', password: 'Clave123!' })
    ).rejects.toMatchObject({ codigoEstado: 409 });

    mockUsuario.emailExiste.mockResolvedValue(false);
    await expect(usuarioService.crear({ email: 'a@b.com' })).rejects.toMatchObject({
      codigoEstado: 400,
      detalles: { campo: 'password' },
    });
  });

  test('crear hashea la contraseña y aplica el rol por defecto', async () => {
    mockUsuario.emailExiste.mockResolvedValue(false);
    mockUsuario.crear.mockImplementation(async (datos) => ({ id: USUARIO_ID, ...datos }));

    const creado = await usuarioService.crear({
      nombre: 'Ana',
      email: 'ana@biblioteca.test',
      password: 'Clave123!',
    });
    expect(creado.rol).toBe('usuario');
    expect(creado.password_hash).not.toBe('Clave123!');
    expect(await bcrypt.compare('Clave123!', creado.password_hash)).toBe(true);
  });

  test('actualizar controla permisos, email duplicado y campos de rol', async () => {
    mockUsuario.obtenerPorId.mockResolvedValue(null);
    await expect(usuarioService.actualizar(USUARIO_ID, {}, USUARIO_ID, false)).rejects.toMatchObject(
      { codigoEstado: 404 }
    );

    mockUsuario.obtenerPorId.mockResolvedValue({
      id: USUARIO_ID,
      email: 'ana@biblioteca.test',
    });
    await expect(
      usuarioService.actualizar(USUARIO_ID, {}, 'otro-id', false)
    ).rejects.toMatchObject({ codigoEstado: 403 });

    mockUsuario.obtenerPorId.mockResolvedValue({
      id: USUARIO_ID,
      email: 'ana@biblioteca.test',
    });
    mockUsuario.emailExiste.mockResolvedValue(true);
    await expect(
      usuarioService.actualizar(USUARIO_ID, { email: 'otra@biblioteca.test' }, USUARIO_ID, false)
    ).rejects.toMatchObject({ codigoEstado: 409 });

    mockUsuario.obtenerPorId.mockResolvedValue({
      id: USUARIO_ID,
      email: 'ana@biblioteca.test',
    });
    mockUsuario.actualizar.mockImplementation(async (_id, datos) => ({
      id: USUARIO_ID,
      ...datos,
    }));
    const actualizado = await usuarioService.actualizar(
      USUARIO_ID,
      { rol: 'admin', activo: false, nombre: 'Ana', password: 'Nueva123!' },
      USUARIO_ID,
      false
    );
    expect(actualizado.rol).toBeUndefined();
    expect(actualizado.activo).toBeUndefined();
    expect(actualizado.password).toBeUndefined();
    expect(await bcrypt.compare('Nueva123!', actualizado.password_hash)).toBe(true);
  });

  test('actualizar devuelve 400 si el repositorio no devuelve fila', async () => {
    mockUsuario.obtenerPorId.mockResolvedValue({ id: USUARIO_ID, email: 'ana@biblioteca.test' });
    mockUsuario.actualizar.mockResolvedValue(null);
    await expect(
      usuarioService.actualizar(USUARIO_ID, { nombre: 'Ana' }, USUARIO_ID, true)
    ).rejects.toMatchObject({ codigoEstado: 400 });
  });

  test('eliminar exige que el usuario exista', async () => {
    mockUsuario.obtenerPorId.mockResolvedValue(null);
    await expect(usuarioService.eliminar(USUARIO_ID)).rejects.toMatchObject({
      codigoEstado: 404,
    });

    mockUsuario.obtenerPorId.mockResolvedValue({ id: USUARIO_ID });
    mockUsuario.eliminarLogico.mockResolvedValue(true);
    await expect(usuarioService.eliminar(USUARIO_ID)).resolves.toBe(true);
  });
});

describe('authService con repositorio simulado', () => {
  test('registro rechaza email duplicado y devuelve token al crear', async () => {
    mockUsuario.emailExiste.mockResolvedValue(true);
    await expect(
      authService.registro({ nombre: 'Ana', email: 'ana@biblioteca.test', password: 'Clave123!' })
    ).rejects.toMatchObject({ codigoEstado: 409 });

    mockUsuario.emailExiste.mockResolvedValue(false);
    mockUsuario.crear.mockResolvedValue({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@biblioteca.test',
      rol: 'usuario',
    });
    const resultado = await authService.registro({
      nombre: 'Ana',
      email: 'ana@biblioteca.test',
      password: 'Clave123!',
    });
    expect(resultado.usuario).not.toHaveProperty('password_hash');
    const payload = jwt.verify(resultado.token, env.JWT_SECRET);
    expect(payload).toMatchObject({ id: USUARIO_ID, email: 'ana@biblioteca.test', rol: 'usuario' });
  });

  test('login rechaza correo inexistente, contraseña incorrecta y cuenta inactiva', async () => {
    mockUsuario.obtenerPorEmail.mockResolvedValue(null);
    await expect(authService.login('nadie@biblioteca.test', 'Clave123!')).rejects.toMatchObject({
      codigoEstado: 401,
      message: 'Credenciales inválidas',
    });

    const hash = bcrypt.hashSync('Clave123!', 4);
    mockUsuario.obtenerPorEmail.mockResolvedValue({
      id: USUARIO_ID,
      password_hash: hash,
      activo: true,
    });
    await expect(authService.login('ana@biblioteca.test', 'otra')).rejects.toMatchObject({
      codigoEstado: 401,
    });

    mockUsuario.obtenerPorEmail.mockResolvedValue({
      id: USUARIO_ID,
      password_hash: hash,
      activo: false,
    });
    await expect(authService.login('ana@biblioteca.test', 'Clave123!')).rejects.toMatchObject({
      codigoEstado: 401,
      message: 'Usuario inactivo',
    });
  });

  test('login correcto devuelve usuario saneado y token válido', async () => {
    mockUsuario.obtenerPorEmail.mockResolvedValue({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@biblioteca.test',
      password_hash: bcrypt.hashSync('Clave123!', 4),
      rol: 'usuario',
      activo: true,
    });
    const resultado = await authService.login('ana@biblioteca.test', 'Clave123!');
    expect(resultado.usuario).toEqual({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@biblioteca.test',
      rol: 'usuario',
      activo: true,
    });
    expect(jwt.verify(resultado.token, env.JWT_SECRET).id).toBe(USUARIO_ID);
  });

  test('Google rechaza credenciales inválidas o correos sin verificar', async () => {
    mockGoogleVerifyIdToken.mockRejectedValue(new Error('invalid token'));
    await expect(authService.iniciarSesionGoogle('credencial-invalida')).rejects.toMatchObject({
      codigoEstado: 401,
    });

    mockGoogleVerifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1',
        email: 'ana@gmail.com',
        email_verified: false,
      }),
    });
    await expect(authService.iniciarSesionGoogle('credencial-no-verificada')).rejects.toMatchObject({
      codigoEstado: 401,
    });
  });

  test('Google crea una cuenta normal y devuelve una sesión sin revelar la clave aleatoria', async () => {
    mockGoogleVerifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1',
        email: 'ANA@gmail.com',
        email_verified: true,
        name: 'Ana',
      }),
    });
    mockUsuario.obtenerPorGoogleSub.mockResolvedValue(null);
    mockUsuario.obtenerPorEmailGoogle.mockResolvedValue(null);
    mockUsuario.crearConGoogle.mockImplementation(async (datos) => ({
      id: USUARIO_ID,
      ...datos,
      activo: true,
    }));

    const resultado = await authService.iniciarSesionGoogle('credencial-valida');
    expect(mockUsuario.crearConGoogle).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Ana',
        email: 'ana@gmail.com',
        google_sub: 'google-sub-1',
        rol: 'usuario',
      })
    );
    expect(resultado.usuario).not.toHaveProperty('password_hash');
    expect(resultado.usuario.rol).toBe('usuario');
    expect(jwt.verify(resultado.token, env.JWT_SECRET).id).toBe(USUARIO_ID);
  });

  test('Google vuelve a usar la cuenta vinculada y no permite cuentas inactivas', async () => {
    mockGoogleVerifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1',
        email: 'ana@gmail.com',
        email_verified: true,
      }),
    });
    mockUsuario.obtenerPorGoogleSub.mockResolvedValue({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@gmail.com',
      google_sub: 'google-sub-1',
      rol: 'usuario',
      activo: false,
    });

    await expect(authService.iniciarSesionGoogle('credencial-valida')).rejects.toMatchObject({
      codigoEstado: 401,
      message: 'Usuario inactivo',
    });
    expect(mockUsuario.obtenerPorEmailGoogle).not.toHaveBeenCalled();
  });

  test('Google vincula un correo Gmail existente sin cambiar su rol', async () => {
    mockGoogleVerifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1',
        email: 'ana@gmail.com',
        email_verified: true,
        name: 'Ana',
      }),
    });
    mockUsuario.obtenerPorGoogleSub.mockResolvedValue(null);
    mockUsuario.obtenerPorEmailGoogle.mockResolvedValue({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@gmail.com',
      google_sub: null,
      rol: 'admin',
      activo: true,
    });
    mockUsuario.vincularGoogle.mockResolvedValue({
      id: USUARIO_ID,
      nombre: 'Ana',
      email: 'ana@gmail.com',
      google_sub: 'google-sub-1',
      rol: 'admin',
      activo: true,
    });

    const resultado = await authService.iniciarSesionGoogle('credencial-valida');
    expect(mockUsuario.vincularGoogle).toHaveBeenCalledWith(USUARIO_ID, 'google-sub-1');
    expect(resultado.usuario.rol).toBe('admin');
  });

  test('obtenerUsuario devuelve 404 cuando no existe', async () => {
    mockUsuario.obtenerPorId.mockResolvedValue(null);
    await expect(authService.obtenerUsuario(USUARIO_ID)).rejects.toMatchObject({
      codigoEstado: 404,
    });

    mockUsuario.obtenerPorId.mockResolvedValue({ id: USUARIO_ID });
    await expect(authService.obtenerUsuario(USUARIO_ID)).resolves.toMatchObject({
      id: USUARIO_ID,
    });
  });
});

describe('reporteService con repositorio simulado', () => {
  test('resumen combina las cuatro consultas en paralelo', async () => {
    mockReporte.totales.mockResolvedValue({ libros_activos: 30 });
    mockReporte.vencidos.mockResolvedValue([{ id: 'p1' }, { id: 'p2' }]);
    mockReporte.masPrestados.mockResolvedValue([{ id: 'l1' }]);
    mockReporte.usuariosConActividad.mockResolvedValue(3);

    const resumen = await reporteService.resumen();
    expect(resumen.totales).toEqual({ libros_activos: 30 });
    expect(resumen.vencidos).toEqual({ total: 2, prestamos: [{ id: 'p1' }, { id: 'p2' }] });
    expect(resumen.mas_prestados).toEqual([{ id: 'l1' }]);
    expect(resumen.usuarios_con_actividad_30_dias).toBe(3);
    expect(mockReporte.masPrestados).toHaveBeenCalledWith(5);
    expect(mockReporte.usuariosConActividad).toHaveBeenCalledWith(30);
  });

  test('vencidos devuelve el total y la lista', async () => {
    mockReporte.vencidos.mockResolvedValue([{ id: 'p1' }]);
    const resultado = await reporteService.vencidos();
    expect(resultado.total).toBe(1);
    expect(resultado.prestamos).toHaveLength(1);
  });

  test('un reporte que supera 5 segundos se rechaza con 503', async () => {
    jest.useFakeTimers();
    try {
      mockReporte.vencidos.mockReturnValue(new Promise(() => {}));
      const promesa = reporteService.vencidos();
      const espera = expect(promesa).rejects.toMatchObject({
        codigoEstado: 503,
        message: 'El reporte tardó más de 5 segundos en generarse',
      });
      jest.advanceTimersByTime(5001);
      await espera;
    } finally {
      jest.useRealTimers();
    }
  });
});

test('AppError conserva detalles y es operativo por defecto', () => {
  const error = new AppError('Fallo', 409, { campo: 'isbn' });
  expect(error).toBeInstanceOf(Error);
  expect(error.codigoEstado).toBe(409);
  expect(error.detalles).toEqual({ campo: 'isbn' });
  expect(error.esOperativo).toBe(true);
});
