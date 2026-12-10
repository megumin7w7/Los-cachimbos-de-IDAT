import passport from 'passport';
import GoogleStrategy from 'passport-google-oauth20'.Strategy;

export const googleAuth = passport.use(new GoogleStrategy(
  {
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback",
    scope: ["profile", "email"],
  },
  async (accessToken, refreshToken, profile, done) => {
    // Aquí buscas o creas el usuario en tu BD
    // El perfil.displayName tiene el nombre completo
    // El perfil.emails[0].value tiene el email
    
    let user = await usuarioService.obtenerPorEmail(profile.emails[0].value);
    
    if (user) {
      // Actualizar nombre si cambió
      await usuarioService.actualizar(user.id, { nombre: profile.displayName });
      done(null, user);
    } else {
      // Crear nuevo usuario con Google
      const newUser = await usuarioService.crear({
        nombre: profile.displayName,
        email: profile.emails[0].value,
        password_hash: '', // Sin contraseña, Google auth solo
        rol: 'usuario',
        activo: true,
      });
      done(null, newUser);
    }
  }
));
