import { crudRouter } from './_crud.js';

export default crudRouter({
  type: 'adset', path: '/adsets', create: 'createAdSet', update: 'updateAdSet',
});
