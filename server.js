import http from 'node:http';
import { handle } from './src/app.js';

const port = process.env.PORT || 3000;
const server = http.createServer(handle);
server.requestTimeout = 0; // large uploads and imports
server.listen(port, () => console.log(`xxtapes on http://localhost:${port}`));
