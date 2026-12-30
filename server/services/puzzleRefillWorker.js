const { parentPort, workerData } = require('node:worker_threads');
const { generateAdaptivePuzzle } = require('./engineService');

generateAdaptivePuzzle(workerData.rating)
  .then(puzzle => parentPort.postMessage({ puzzle }))
  .catch(error => parentPort.postMessage({ error: error.message }));
