import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth';
import authRoutes from './routes/auth';
import statusRoutes from './routes/status';
import systemRoutes from './routes/system';
import firewallRoutes from './routes/firewall';
import restRoutes from './routes/rest';
import interfacesRoutes from './routes/interfaces';
import vpnRoutes from './routes/vpn';
import servicesRoutes from './routes/services';
import monitoringRoutes from './routes/monitoring';

const app = express();
const PORT = Number(process.env.PORT) || 443;

// Middleware
app.use(cors());
app.use(express.json());

// Auth routes — no auth middleware
app.use('/api/v2/auth', authRoutes);

// All other routes require auth
app.use('/api/v2', authMiddleware);
app.use('/api/v2', restRoutes); // everything the shared store keeps
app.use('/api/v2/status', statusRoutes);
app.use('/api/v2/system', systemRoutes);
app.use('/api/v2/diagnostics', systemRoutes);
app.use('/api/v2', systemRoutes); // for /users, /user, /user/groups, /user/group
// These declare their full path below /api/v2
app.use('/api/v2', firewallRoutes, interfacesRoutes, vpnRoutes, servicesRoutes, monitoringRoutes);

// Startup
app.listen(PORT, () => {
  console.log(`[pfsense-mock-api] Server running on port ${PORT}`);
  console.log(`[pfsense-mock-api] Auth endpoint: POST http://localhost:${PORT}/api/v2/auth/jwt`);
  console.log(`[pfsense-mock-api] Default credentials: admin / pfsense`);
});