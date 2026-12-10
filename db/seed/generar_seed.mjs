import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const SALT_ROUNDS = 10;

async function hash(password) {
  return await bcrypt.hash(password, SALT_ROUNDS);
}

async function generar() {
  const adminHash = await hash('Admin123!');
  const userHash = await hash('Usuario123!');

  let sql = `-- ============================================================================
-- Seed: Datos de ejemplo para la biblioteca digital
-- Contraseñas hasheadas con bcrypt (costo 10). Nunca se almacenan en claro.
-- ============================================================================

-- Categorías (8)
INSERT INTO categorias (nombre) VALUES
  ('Ficción'),
  ('No Ficción'),
  ('Ciencia'),
  ('Tecnología'),
  ('Historia'),
  ('Arte'),
  ('Infantil'),
  ('Biografía')
ON CONFLICT (nombre) DO NOTHING;

-- Autores (15)
INSERT INTO autores (nombre) VALUES
  ('Gabriel García Márquez'),
  ('Isabel Allende'),
  ('Mario Vargas Llosa'),
  ('Julio Cortázar'),
  ('J.K. Rowling'),
  ('George R.R. Martin'),
  ('Isaac Asimov'),
  ('Carl Sagan'),
  ('Yuval Noah Harari'),
  ('Malcolm Gladwell'),
  ('Frida Kahlo'),
  ('Pablo Picasso'),
  ('Walt Disney'),
  ('María Montessori'),
  ('Nelson Mandela')
ON CONFLICT (nombre) DO NOTHING;

-- Usuarios (5, 1 admin)
INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES
  ('Administrador Sistema', 'admin@biblioteca.com', '${adminHash}', 'admin', true),
  ('Usuario Ejemplo 1', 'usuario1@biblioteca.com', '${userHash}', 'usuario', true),
  ('Usuario Ejemplo 2', 'usuario2@biblioteca.com', '${userHash}', 'usuario', true),
  ('Usuario Ejemplo 3', 'usuario3@biblioteca.com', '${userHash}', 'usuario', true),
  ('Usuario Ejemplo 4', 'usuario4@biblioteca.com', '${userHash}', 'usuario', true)
ON CONFLICT (email) DO NOTHING;
`;

  const outputPath = path.join(process.cwd(), 'db', 'seed', '001_datos_ejemplo.sql');
  fs.writeFileSync(outputPath, sql, 'utf8');
  console.log(`Parte 1 escrita en: ${outputPath}`);
  console.log(`Hash admin: ${adminHash}`);
  console.log(`Hash usuario: ${userHash}`);
}

generar().catch(err => {
  console.error('Error generando seed:', err);
  process.exit(1);
});
