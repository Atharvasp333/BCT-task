import { config } from '../config.js';
import { crudRouter } from './_crud.js';

export default crudRouter({
  type: 'ad', path: '/ads', create: 'createAd', update: 'updateAd',
  defaults: { creative: { page_id: config.pageId } }, // fall back to the configured page
});
