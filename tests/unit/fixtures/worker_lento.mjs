import { parentPort } from 'node:worker_threads';

// Worker que recibe tareas pero nunca responde, para probar el tiempo límite.
parentPort.on('message', () => {});
