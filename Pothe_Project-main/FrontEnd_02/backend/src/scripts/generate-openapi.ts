import fs from 'fs';
import path from 'path';
import { buildOpenApiDocument } from '../lib/openapi';

// Ensure all module routes are imported so openApiRegistry definitions register
import '../modules/assignments/assignment.routes';
import '../modules/buses/bus.routes';
import '../modules/complaints/complaint.routes';
import '../modules/counts/count.routes';
import '../modules/devices/device.routes';
import '../modules/discovery/discovery.routes';
import '../modules/government/government.routes';
import '../modules/notifications/notification.routes';
import '../modules/owner/owner.routes';
import '../modules/routes/route.routes';
import '../modules/users/user.routes';

const doc = buildOpenApiDocument();
const outputPath = path.resolve(__dirname, '../../openapi.json');
fs.writeFileSync(outputPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
console.log(`Generated OpenAPI spec at ${outputPath}`);
