import dotenv from 'dotenv';
dotenv.config();

// PORT no es obligatoria: en Vercel la asigna la plataforma y en local vale 3000.
const requeridas = ['DATABASE_URL', 'JWT_SECRET', 'NODE_ENV', 'CORS_ORIGIN'];

for (const variable of requeridas) {
  if (!process.env[variable]) {
    console.error(`❌ ERROR: La variable de entorno ${variable} no está definida.`);
    console.error(`   Copia .env.example a .env y rellena todos los valores.`);
    process.exit(1);
  }
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  NODE_ENV: process.env.NODE_ENV,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  GOOGLE_CLIENT_ID: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  PORT: parseInt(process.env.PORT || '3000', 10),
};
