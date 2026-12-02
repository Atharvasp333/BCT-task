import { config } from '../config.js';
import mock from './mockService.js';
import real from './metaService.js';

// Same interface either way; chosen by USE_MOCK
export const services = config.useMock ? mock : real;
