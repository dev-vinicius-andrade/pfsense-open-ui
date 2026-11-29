import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth';
import authRoutes from './routes/auth';
import statusRoutes from './routes/status';
import systemRoutes from './routes/system';
import firewallRoutes from './routes/firewall';
import natRoutes from './routes/nat';
import interfacesRoutes from './routes/interfaces';
import vpnRoutes from './routes/vpn';
import servicesRoutes from './routes/services';
import monitoringRoutes from './routes/monitoring';

const app = express();
const PORT = 443;

// Middleware
app.use(cors());
app.use(express.json());

// Auth routes — no auth middleware
app.use('/api/v2/auth', authRoutes);

// All other routes require auth
app.use('/api/v2/status', authMiddleware, statusRoutes);
app.use('/api/v2/system', authMiddleware, systemRoutes);
app.use('/api/v2', authMiddleware, systemRoutes); // for /users, /user, /user_groups, /user_group
app.use('/api/v2/diagnostics', authMiddleware, systemRoutes);
app.use('/api/v2/firewall', authMiddleware, firewallRoutes);
app.use('/api/v2/firewall/nat', authMiddleware, natRoutes);
app.use('/api/v2/interfaces', authMiddleware, interfacesRoutes);
app.use('/api/v2/interface', authMiddleware, interfacesRoutes); // singular form for some endpoints
app.use('/api/v2/vpn', authMiddleware, vpnRoutes);
app.use('/api/v2/services', authMiddleware, servicesRoutes);
app.use('/api/v2', authMiddleware, monitoringRoutes); // for /firewall/states, /status/logs/*

// Startup
app.listen(PORT, () => {
  console.log(`[pfsense-mock-api] Server running on port ${PORT}`);
  console.log(`[pfsense-mock-api] Auth endpoint: POST http://localhost:${PORT}/api/v2/auth/jwt`);
  console.log(`[pfsense-mock-api] Default credentials: admin / pfsense`);
});