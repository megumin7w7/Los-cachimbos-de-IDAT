const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

const LOTE_SIZE = 100;
const FILAS_TOTALES = 5000;

function generarDatosPrueba() {
  const lineas = ['isbn,titulo,autor_id,categoria_id,anio_publicacion,editorial,descripcion,portada_url,copias_totales,copias_disponibles,activo'];
  for (let i = 1; i <= FILAS_TOTALES; i++) {
    const isbn = `978-0-1404-${i.toString().padStart(5, '0')}`;
    lineas.push(`${isbn},Libro ${i},50d5fdac-1eb2-4ae2-a457-bb819599fb96,cf958aa8-e35a-488a-a4c1-eb2416e8f935,2020+i,Editorial ${i},Desc ${i},https://example.com/covers/${i}.jpg,5+i,5+i,i%2===0`);
  }
  return Buffer.from(lineas.join('\r\n')).toString('base64');
}

module.exports = { generarDatosPrueba, LOTE_SIZE, FILAS_TOTALES };
