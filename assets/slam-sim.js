import { Room, OccupancyGrid, FREE, WALL, SIZE, cellAt, center } from './slam-grid.js';
import { planPath, safeSegment, BODY_RADIUS, CLEARANCE } from './slam-planner.js';
import { Lidar } from './slam-lidar.js';

export const STEP = 1 / 60;
const SPEED = 4.8;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export class SlamWorld {
  constructor(preset = 'Studio') { this.reset(preset); }

  reset(preset = this.preset) {
    this.preset = preset;
    this.room = new Room(preset);
    this.map = new OccupancyGrid();
    this.sensor = new Lidar();
    this.body = {x: 3.5, y: 3.5, heading: 0};
    this.pose = {...this.body};
    this.auto = true;
    this.path = [];
    this.target = this.waypoint = this.arrived = -1;
    this.lastAttempt = -1;
    this.wallRevision = this.replans = this.chimes = this.travel = 0;
    this.complete = false;
    this.message = 'Looking for the edge of the map.';
    this.scan(0);
    this.replan();
  }

  scan(dt) {
    this.sensor.measure(this.room, this.body, dt);
    this.sensor.integrate(this.map, this.pose);
    if (!this.complete && this.map.known === SIZE) {
      this.complete = true;
      this.chimes++;
      if (this.auto) { this.path = []; this.target = -1; }
      this.message = 'Room mapped. Choose a destination.';
    }
  }

  replan() {
    this.lastAttempt = this.map.revision;
    this.wallRevision = this.map.wallRevision;
    this.path = [];
    this.target = -1;
    if ((!this.auto && this.waypoint < 0) || (this.auto && this.complete)) return;
    const start = cellAt(this.pose.x,this.pose.y);
    const route = planPath(this.map, start, this.auto ? null : this.waypoint);
    if (!route) {
      this.message = this.auto ? 'No reachable frontier. Open a passage or reset.' : 'Waypoint blocked. Choose another mapped cell.';
      return;
    }
    this.follow(route, start);
  }

  follow(route, start) {
    this.target = route.target;
    this.path = route.path;
    const c = center(start);
    // Rejoin the current cell centre before taking a new edge mid-turn.
    if (Math.hypot(c.x-this.pose.x,c.y-this.pose.y) > 0.04 || !this.path.length) this.path.unshift(start);
    this.lastAttempt = this.map.revision;
    this.wallRevision = this.map.wallRevision;
    this.message = this.auto ? 'Exploring the nearest frontier.' : 'Driving to your waypoint.';
  }

  setAuto(value) {
    this.auto = value;
    this.waypoint = this.arrived = -1;
    this.message = value && !this.complete ? 'Looking for the edge of the map.' : 'Choose a mapped cell to drive there.';
    this.replan();
  }

  navigate(id) {
    if (this.map.cells[id] !== FREE) return 'Choose mapped floor for a waypoint.';
    const start = cellAt(this.pose.x,this.pose.y);
    const route = planPath(this.map,start,id);
    if (!route) return 'There is no mapped route to that cell yet.';
    this.auto = false;
    this.waypoint = id;
    this.arrived = -1;
    this.follow(route,start);
    return this.message;
  }

  editWall(id, erase) {
    if (id < 0) return false;
    const c = center(id);
    if (!erase && Math.abs(this.body.x-c.x) <= 0.5 + CLEARANCE && Math.abs(this.body.y-c.y) <= 0.5 + CLEARANCE) return false;
    // Editing changes only the physical room. The planner learns about it on a scan.
    return this.room.edit(id, erase);
  }

  pathIsSafe() {
    let a = this.pose;
    const occupied = id => this.map.cells[id] === WALL;
    for (const id of this.path) {
      const b = center(id);
      if (this.map.cells[id] !== FREE || !safeSegment(a.x,a.y,b.x,b.y,occupied)) return false;
      a = b;
    }
    return true;
  }

  arrive() {
    if (this.waypoint >= 0) {
      this.arrived = this.waypoint;
      this.waypoint = -1;
      this.chimes++;
      this.message = 'Waypoint reached.';
    }
    this.target = -1;
    this.lastAttempt = -1;
  }

  drive(dt) {
    const c = center(this.path[0]), dx = c.x-this.pose.x, dy = c.y-this.pose.y;
    const distance = Math.hypot(dx,dy);
    if (distance < 0.035) {
      this.path.shift();
      if (!this.path.length) this.arrive();
      return;
    }
    const desired = Math.atan2(dy,dx);
    const error = Math.atan2(Math.sin(desired-this.pose.heading), Math.cos(desired-this.pose.heading));
    const turn = clamp(error,-6.5*dt,6.5*dt);
    this.body.heading += turn;
    this.pose.heading += turn;
    if (Math.abs(error-turn) > 0.09) return;
    const advance = Math.min(distance, SPEED*dt);
    const mx = dx/distance*advance, my = dy/distance*advance;
    if (!safeSegment(this.body.x,this.body.y,this.body.x+mx,this.body.y+my,id=>this.room.solid(id),BODY_RADIUS)) {
      this.path = []; this.lastAttempt = -1;
      return;
    }
    this.body.x += mx; this.body.y += my;
    // Simulated encoders slightly over-read translation; scan matching corrects it.
    this.pose.x += mx*1.0004; this.pose.y += my*1.0004;
    this.travel += advance;
  }

  step(dt = STEP) {
    this.scan(dt);
    if (this.map.wallRevision !== this.wallRevision) {
      this.wallRevision = this.map.wallRevision;
      if (this.path.length && !this.pathIsSafe()) {
        this.replans++;
        this.replan();
      }
    }
    if (!this.path.length && this.target < 0 && this.lastAttempt !== this.map.revision) this.replan();
    if (this.path.length) this.drive(dt);
  }
}
