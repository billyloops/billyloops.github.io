// Studio builds its own game counters lazily. Opening preferences must never
// create a visit, launch a template or send an event.
import { counter, bindPlayStats } from '/assets/engagement.js?v=stats34';

bindPlayStats(counter(window, undefined, {autoVisit:false}));
