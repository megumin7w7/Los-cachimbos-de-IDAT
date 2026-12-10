const audio = document.getElementById('audio-fondo');

if (!audio) {
  throw new Error('No se encontró el elemento de música de fondo.');
}

audio.volume = 0.35;

function retirarEscuchas() {
  document.removeEventListener('pointerdown', intentarReproducir);
  document.removeEventListener('keydown', intentarReproducir);
}

function intentarReproducir() {
  const promesa = audio.play();
  if (!promesa || typeof promesa.then !== 'function') {
    retirarEscuchas();
    return;
  }

  promesa
    .then(retirarEscuchas)
    .catch((error) => {
      if (error?.name !== 'NotAllowedError') {
        console.error('No se pudo reproducir la música de fondo.', error);
      }
    });
}

document.addEventListener('pointerdown', intentarReproducir);
document.addEventListener('keydown', intentarReproducir);
intentarReproducir();
