import { Router } from '../lib/http';
import * as agent from './agent';
import * as auth from './auth';
import * as connections from './connections';
import * as dashboard from './dashboard';
import * as discounts from './discounts';
import * as people from './people';
import * as hooks from './hooks';
import * as kb from './kb';
import * as recovery from './recovery';
import * as sales from './sales';
import * as support from './support';
import * as testing from './testing';
import * as ask from './ask';
import * as reports from './reports';
import * as voice from './voice';
import * as locks from './locks';
import * as comments from './comments';
import * as outreach from './outreach';

/** Every API route in one place. Each module owns its own paths. */
export function buildRouter(): Router {
  const r = new Router();
  auth.register(r);
  locks.register(r);
  agent.register(r);
  dashboard.register(r);
  people.register(r);
  kb.register(r);
  voice.register(r);
  ask.register(r);
  reports.register(r);
  recovery.register(r);
  discounts.register(r);
  sales.register(r);
  comments.register(r);
  outreach.register(r);
  support.register(r);
  connections.register(r);
  hooks.register(r);
  testing.register(r);
  return r;
}
