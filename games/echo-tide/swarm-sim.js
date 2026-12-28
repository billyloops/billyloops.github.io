/**
 * Echo Tide: Abyssal Swarm 3D — Deterministic Arctic Ocean Wave & Decentralized Swarm AI Engine
 *
 * Powers 3 escalating Arctic rescue missions:
 *  1. "whiteout" — Whiteout Beacon (Local Acoustic Mesh Relay under Radio Blackout)
 *  2. "swell"    — Rogue Swell Relay (Storm Cross-Currents & Dynamic Iceberg Drift)
 *  3. "trench"   — Abyssal Trench Search (Midnight Fog, Sonar Echoes & 5-Survivor Consensus)
 *
 * Pure ES module with zero DOM dependencies so it runs identically in 3D WebGL and Node tests.
 */

export const ECHO_MISSIONS = [
  {
    id: 'whiteout',
    num: '01',
    title: 'Whiteout Beacon',
    tag: 'Mesh Relay',
    briefing:
      'Satellite radio just failed in an Arctic squall! Keep your 6 rescue drones linked in a local acoustic mesh to locate 3 stranded life-rafts and guide them to the Icebreaker.',
    shipPos: { x: -10.5, z: 0.0 },
    current: { x: 0.12, z: 0.05 },
    waveAmp: 0.42,
    fogDensity: 0.022,
    commsRange: 6.4,
    radioBlackoutDefault: true,
    icebergs: [
      { x: -3.2, z: -4.2, r: 1.75, h: 2.6 },
      { x: 1.4, z: 2.8, r: 1.95, h: 3.1 },
      { x: 5.5, z: -3.4, r: 1.65, h: 2.4 },
      { x: -1.8, z: 5.4, r: 1.45, h: 2.1 },
    ],
    survivors: [
      { id: 0, x: 2.8, z: -4.8 },
      { id: 1, x: 7.4, z: 1.6 },
      { id: 2, x: 4.2, z: 5.8 },
    ],
    defaults: {
      separation: 62,
      relayCohesion: 66,
      beaconPull: 72,
      radioBlackout: true,
      autopilot: true,
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Whispering Down a Rescue Chain',
        body: 'When a blizzard knocks out cell towers, one drone out at sea can’t call the ship directly. Instead, drones pass sonar messages neighbor-to-neighbor—like hikers shouting down a canyon—so the whole pod stays coordinated without a central boss!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Resilient Multi-Agent Handoffs',
        body: 'Centralized orchestrators fail the moment one link drops. Local peer-to-peer mesh rules (Separation + Relay Cohesion + Goal Pull) let each agent make useful decisions using only nearby state.',
      },
      builder: {
        badge: '⚡ Builder Lens · Decentralized POMDP & Local Consensus Graphs',
        body: 'Under radio blackout (comms radius r = 6.4m), agents operate as a Decentralized POMDP. Connected components in the proximity graph G(V, E) propagate survivor detections O(diam(G)) hops back to the Icebreaker sink.',
      },
    },
  },
  {
    id: 'swell',
    num: '02',
    title: 'Rogue Swell Relay',
    tag: 'Storm Drift',
    briefing:
      'Heavy cross-currents are pushing icebergs and 4 life-rafts across the fjord! Tune Separation high enough to fan out your acoustic net without losing your mesh relay chain.',
    shipPos: { x: -11.0, z: -1.5 },
    current: { x: -0.22, z: 0.34 },
    waveAmp: 0.64,
    fogDensity: 0.025,
    commsRange: 6.1,
    radioBlackoutDefault: true,
    icebergs: [
      { x: -4.2, z: 2.2, r: 1.85, h: 2.9 },
      { x: 0.2, z: -3.2, r: 2.1, h: 3.4 },
      { x: 3.8, z: 1.8, r: 1.75, h: 2.7 },
      { x: 7.2, z: -4.6, r: 1.6, h: 2.3 },
      { x: 2.6, z: 6.0, r: 1.5, h: 2.2 },
    ],
    survivors: [
      { id: 0, x: -0.6, z: -6.4 },
      { id: 1, x: 5.4, z: -1.8 },
      { id: 2, x: 8.6, z: 3.4 },
      { id: 3, x: 1.8, z: 3.8 },
    ],
    defaults: {
      separation: 70,
      relayCohesion: 60,
      beaconPull: 76,
      radioBlackout: true,
      autopilot: true,
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Spreading Out Without Getting Lost',
        body: 'If rescue boats huddle too close together, they miss people drifting in other parts of the bay. If they spread too far apart, they lose radio contact! Finding the sweet spot lets the team sweep the whole storm.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Exploration vs. Coordination Trade-off',
        body: 'In multi-agent research or coding swarms, high separation avoids duplicate work while relay cohesion prevents agents from contradicting each other under shifting context.',
      },
      builder: {
        badge: '⚡ Builder Lens · Reynolds Boids + Drift Compensation Under Dynamic Obstacles',
        body: 'Balancing inverse-square repulsion F_sep with graph-connectivity attraction F_relay maximizes spatial entropy H(p) while keeping algebraic connectivity λ_2(L) > 0 across advected storm currents.',
      },
    },
  },
  {
    id: 'trench',
    num: '03',
    title: 'Abyssal Trench Search',
    tag: 'Sonar Echo',
    briefing:
      'Arctic midnight whiteout! Fire 3D Sonar Pings (Space) to light up 5 hidden survivors tucked behind towering ice ridges and bring the entire crew home.',
    shipPos: { x: -11.2, z: 0.5 },
    current: { x: 0.16, z: -0.18 },
    waveAmp: 0.72,
    fogDensity: 0.032,
    commsRange: 6.6,
    radioBlackoutDefault: true,
    icebergs: [
      { x: -4.5, z: -3.5, r: 2.0, h: 3.5 },
      { x: -1.5, z: 3.5, r: 1.9, h: 3.2 },
      { x: 2.8, z: -0.6, r: 2.2, h: 3.8 },
      { x: 6.4, z: 4.5, r: 1.75, h: 2.9 },
      { x: 6.8, z: -4.8, r: 1.8, h: 3.0 },
    ],
    survivors: [
      { id: 0, x: -0.4, z: -6.2 },
      { id: 1, x: 4.5, z: -5.4 },
      { id: 2, x: 9.2, z: -0.8 },
      { id: 3, x: 8.4, z: 5.4 },
      { id: 4, x: 1.8, z: 6.2 },
    ],
    defaults: {
      separation: 74,
      relayCohesion: 64,
      beaconPull: 80,
      radioBlackout: true,
      autopilot: true,
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Seeing With Sound Like Dolphins',
        body: 'In pitch-black fog, cameras go blind—so the swarm fires underwater sonar pings! Each sound wave bounces off icebergs and survivor beacons, painting a glowing map of the ocean.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Active Sensing & Tool-Call Probing',
        body: 'When an AI agent lacks full visibility, it shouldn’t guess blindly—it fires targeted probes (search, read, test) and shares every new discovery across the whole team.',
      },
      builder: {
        badge: '⚡ Builder Lens · Active Information Gathering & Acoustic Belief Updating',
        body: 'Each Spacebar sonar ping expands an isotropic acoustic wavefront r(t) = c_s·t, collapsing survivor position uncertainty σ² → 0 and injecting newly observed coordinates into the distributed consensus table.',
      },
    },
  },
];

export function getEchoMission(id) {
  return ECHO_MISSIONS.find((m) => m.id === id) || ECHO_MISSIONS[0];
}

/**
 * Deterministic multi-component Gerstner-style storm ocean height at world (x, z, t).
 * Shared identically by the 3D displaced ocean mesh, floating icebergs, rafts, and drones!
 */
export function waveHeight(x, z, t, amp = 0.48) {
  const w1 = Math.sin(x * 0.34 + t * 1.65) * 0.52;
  const w2 = Math.cos(z * 0.42 - t * 1.35 + x * 0.14) * 0.34;
  const w3 = Math.sin((x - z) * 0.58 + t * 2.15) * 0.14;
  return (w1 + w2 + w3) * amp;
}

export class EchoSwarmWorld {
  constructor(missionId = 'whiteout') {
    this.setMission(missionId);
  }

  setMission(missionId, customRules = null) {
    this.mission = getEchoMission(missionId);
    this.rules = {
      ...this.mission.defaults,
      ...(customRules || {}),
    };
    this.reset();
  }

  setRules(partial) {
    this.rules = { ...this.rules, ...partial };
  }

  reset() {
    const m = this.mission;
    this.time = 0;
    this.finished = false;
    this.events = [];
    this.sonarPulses = [];
    this.meshLinks = [];
    this.meshConnectivityPct = 100;
    this.coveragePct = 24;
    this.input = { x: 0, z: 0 };

    this.icebergs = m.icebergs.map((b, i) => ({
      id: i,
      x: b.x,
      z: b.z,
      baseX: b.x,
      baseZ: b.z,
      r: b.r,
      h: b.h,
      y: 0,
    }));

    this.survivors = m.survivors.map((s) => ({
      id: s.id,
      x: s.x,
      z: s.z,
      y: 0,
      discovered: m.id !== 'trench', // Trench survivors start hidden until sonar or drone proximity!
      escortedBy: -1,
      rescued: false,
      flarePulse: 0,
    }));

    // 6 Autonomous Rescue Drones (Drone 0 = Vega Lead Command Skiff, Drones 1–5 = Kip Swarm Pod)
    this.drones = Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * Math.PI * 2;
      return {
        id: i,
        isLead: i === 0,
        x: m.shipPos.x + 2.2 + Math.cos(ang) * 1.4,
        z: m.shipPos.z + Math.sin(ang) * 1.8,
        y: 0.7,
        vx: 1.2,
        vz: 0,
        yaw: 0,
        carryingSurvivorId: -1,
        connectedToShip: true,
        sepForce: { x: 0, z: 0 },
        goalForce: { x: 0, z: 0 },
      };
    });

    this._recomputeMeshLinks();
  }

  setPlayerInput(ix, iz) {
    this.input.x = Math.max(-1, Math.min(1, ix));
    this.input.z = Math.max(-1, Math.min(1, iz));
  }

  triggerSonarPing(originX = null, originZ = null) {
    const lead = this.drones[0];
    const ox = originX !== null ? originX : lead.x;
    const oz = originZ !== null ? originZ : lead.z;
    const pulse = {
      x: ox,
      z: oz,
      radius: 0.5,
      maxRadius: 19.5,
      speed: 14.5,
      alpha: 1.0,
    };
    this.sonarPulses.push(pulse);
    this.events.push({ type: 'sonar_ping', x: ox, y: 0.5, z: oz });
    return pulse;
  }

  step(dt) {
    this.events.length = 0;
    const h = Math.min(0.05, Math.max(0.001, dt));
    this.time += h;

    const m = this.mission;
    const r = this.rules;

    // 1. Update wave-bobbing icebergs with subtle storm drift
    for (const berg of this.icebergs) {
      berg.x = berg.baseX + Math.sin(this.time * 0.25 + berg.id) * 0.45 + m.current.x * Math.sin(this.time * 0.3) * 0.6;
      berg.z = berg.baseZ + Math.cos(this.time * 0.22 + berg.id) * 0.45 + m.current.z * Math.sin(this.time * 0.3) * 0.6;
      berg.y = waveHeight(berg.x, berg.z, this.time, m.waveAmp);
    }

    // 2. Step expanding 3D Sonar Pings & reveal hidden survivors
    for (let i = this.sonarPulses.length - 1; i >= 0; i--) {
      const p = this.sonarPulses[i];
      p.radius += p.speed * h;
      p.alpha = Math.max(0, 1 - p.radius / p.maxRadius);

      for (const s of this.survivors) {
        if (!s.rescued && !s.discovered) {
          const d = Math.hypot(s.x - p.x, s.z - p.z);
          if (Math.abs(d - p.radius) < 1.35) {
            s.discovered = true;
            s.flarePulse = 1.0;
            this.events.push({ type: 'survivor_ping', id: s.id, x: s.x, y: 0.6, z: s.z });
          }
        }
      }

      if (p.radius >= p.maxRadius) {
        this.sonarPulses.splice(i, 1);
      }
    }

    // 3. Recompute Local Peer-to-Peer Acoustic Mesh Graph (for Radio Blackout Consensus)
    this._recomputeMeshLinks();

    // 4. Decentralized Swarm Steering Forces (Separation + Relay Cohesion + Beacon Pull + Obstacle Avoidance)
    const sepWeight = (r.separation / 100) * 5.2;
    const relayWeight = (r.relayCohesion / 100) * 2.4;
    const pullWeight = (r.beaconPull / 100) * 4.6;

    for (const d of this.drones) {
      let fx = 0;
      let fz = 0;
      let sepX = 0;
      let sepZ = 0;

      // Neighbor Separation & Local Velocity Alignment
      let neighCount = 0;
      let avgX = 0;
      let avgZ = 0;
      let avgVx = 0;
      let avgVz = 0;

      for (const other of this.drones) {
        if (other.id === d.id) continue;
        const dx = d.x - other.x;
        const dz = d.z - other.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist < 3.1) {
          const push = (3.1 - dist) / 3.1;
          sepX += (dx / dist) * push * sepWeight;
          sepZ += (dz / dist) * push * sepWeight;
        }
        if (dist < m.commsRange * 1.15) {
          neighCount++;
          avgX += other.x;
          avgZ += other.z;
          avgVx += other.vx;
          avgVz += other.vz;
        }
      }

      fx += sepX;
      fz += sepZ;

      if (neighCount > 0 && r.radioBlackout) {
        const cx = avgX / neighCount - d.x;
        const cz = avgZ / neighCount - d.z;
        const cDist = Math.hypot(cx, cz) || 1;
        // Gently pull back toward neighbor cloud only if drifting near comms limit
        if (cDist > m.commsRange * 0.58) {
          fx += (cx / cDist) * relayWeight;
          fz += (cz / cDist) * relayWeight;
        }
        fx += (avgVx / neighCount - d.vx) * 0.22;
        fz += (avgVz / neighCount - d.vz) * 0.22;
      }

      // Target Selection (Manual player steering on Lead Skiff if autopilot OFF or keys pressed)
      let gx = 0;
      let gz = 0;
      const manualActive = d.isLead && (!r.autopilot || Math.hypot(this.input.x, this.input.z) > 0.15);

      if (manualActive) {
        gx = this.input.x * 6.5;
        gz = this.input.z * 6.5;
      } else if (d.carryingSurvivorId >= 0) {
        // Escort rescued survivor directly back to the Arctic Icebreaker!
        const dx = m.shipPos.x - d.x;
        const dz = m.shipPos.z - d.z;
        const dist = Math.hypot(dx, dz) || 1;
        gx = (dx / dist) * (pullWeight + 1.8);
        gz = (dz / dist) * (pullWeight + 1.8);
      } else {
        // Distribute drones across unassigned survivors so the pod fans out cleanly!
        const unassigned = this.survivors.filter(
          (s) => !s.rescued && (s.escortedBy < 0 || s.escortedBy === d.id) &&
            (!r.radioBlackout || s.discovered || Math.hypot(s.x - d.x, s.z - d.z) < 5.5 || d.connectedToShip)
        );
        const bestS = unassigned.length > 0 ? unassigned[d.id % unassigned.length] : null;
        if (bestS) {
          const dx = bestS.x - d.x;
          const dz = bestS.z - d.z;
          const dist = Math.hypot(dx, dz) || 1;
          gx = (dx / dist) * (pullWeight + 1.8);
          gz = (dz / dist) * (pullWeight + 1.8);
        } else {
          // Autonomous sweeping patrol pattern across the storm bay
          const patrolAng = this.time * 0.55 + d.id * 1.1;
          const px = Math.cos(patrolAng) * 7.8;
          const pz = Math.sin(patrolAng * 1.3) * 5.8;
          const dx = px - d.x;
          const dz = pz - d.z;
          const dist = Math.hypot(dx, dz) || 1;
          gx = (dx / dist) * 2.8;
          gz = (dz / dist) * 2.8;
        }
      }

      fx += gx;
      fz += gz;

      // Iceberg Collision Avoidance Force
      for (const berg of this.icebergs) {
        const dx = d.x - berg.x;
        const dz = d.z - berg.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const safeR = berg.r + 1.35;
        if (dist < safeR) {
          const repel = ((safeR - dist) / safeR) * 14.0;
          fx += (dx / dist) * repel;
          fz += (dz / dist) * repel;
        }
      }

      // Ocean storm drift + velocity integration
      d.vx += (fx + m.current.x * 1.4 - d.vx * 1.6) * h;
      d.vz += (fz + m.current.z * 1.4 - d.vz * 1.6) * h;

      const maxSpd = d.carryingSurvivorId >= 0 ? 5.8 : 6.8;
      const spd = Math.hypot(d.vx, d.vz);
      if (spd > maxSpd) {
        d.vx = (d.vx / spd) * maxSpd;
        d.vz = (d.vz / spd) * maxSpd;
      }

      d.x = Math.max(-13.2, Math.min(12.2, d.x + d.vx * h));
      d.z = Math.max(-8.4, Math.min(8.4, d.z + d.vz * h));
      d.y = waveHeight(d.x, d.z, this.time, m.waveAmp) + 0.68;

      if (spd > 0.2) d.yaw = Math.atan2(d.vx, d.vz);
      d.sepForce.x = sepX;
      d.sepForce.z = sepZ;
      d.goalForce.x = gx;
      d.goalForce.z = gz;

      // Hard iceberg bounce check
      for (const berg of this.icebergs) {
        const dx = d.x - berg.x;
        const dz = d.z - berg.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist < berg.r + 0.45) {
          d.x = berg.x + (dx / dist) * (berg.r + 0.48);
          d.z = berg.z + (dz / dist) * (berg.r + 0.48);
          this.events.push({ type: 'ice_bump', x: d.x, y: d.y, z: d.z });
        }
      }
    }

    // 5. Survivor Discovery, Pickup Tow & Icebreaker Delivery
    for (const s of this.survivors) {
      if (s.rescued) continue;
      s.flarePulse = Math.max(0, s.flarePulse - h * 0.6);

      if (s.escortedBy >= 0) {
        const carrier = this.drones[s.escortedBy];
        s.x += (carrier.x - s.x) * Math.min(1, h * 5.2);
        s.z += (carrier.z - s.z) * Math.min(1, h * 5.2);
        s.y = waveHeight(s.x, s.z, this.time, m.waveAmp) + 0.25;

        const shipDist = Math.hypot(s.x - m.shipPos.x, s.z - m.shipPos.z);
        if (shipDist < 2.4) {
          s.rescued = true;
          carrier.carryingSurvivorId = -1;
          this.events.push({ type: 'survivor_rescued', id: s.id, x: m.shipPos.x, y: 1.0, z: m.shipPos.z });
        }
      } else {
        // Gentle storm drift for unrescued life-rafts
        s.x = Math.max(-8.0, Math.min(11.2, s.x + m.current.x * 0.25 * h));
        s.z = Math.max(-7.4, Math.min(7.4, s.z + m.current.z * 0.25 * h));
        s.y = waveHeight(s.x, s.z, this.time, m.waveAmp) + 0.22;

        for (const d of this.drones) {
          const dist = Math.hypot(d.x - s.x, d.z - s.z);
          if (!s.discovered && dist < 4.2) {
            s.discovered = true;
            s.flarePulse = 1.0;
            this.events.push({ type: 'survivor_ping', id: s.id, x: s.x, y: 0.6, z: s.z });
          }
          if (d.carryingSurvivorId < 0 && dist < 1.35) {
            s.discovered = true;
            s.escortedBy = d.id;
            d.carryingSurvivorId = s.id;
            this.events.push({ type: 'survivor_pickup', id: s.id, x: s.x, y: s.y, z: s.z });
            break;
          }
        }
      }
    }

    // 6. Check Mission Complete
    const rescuedCount = this.survivors.filter((s) => s.rescued).length;
    if (!this.finished && rescuedCount === this.survivors.length) {
      this.finished = true;
      this.events.push({ type: 'mission_complete', x: m.shipPos.x, y: 1.4, z: m.shipPos.z });
    }

    // Spatial coverage spread metric (0-100%)
    let pairSum = 0;
    let pairs = 0;
    for (let i = 0; i < this.drones.length; i++) {
      for (let j = i + 1; j < this.drones.length; j++) {
        pairSum += Math.hypot(this.drones[i].x - this.drones[j].x, this.drones[i].z - this.drones[j].z);
        pairs++;
      }
    }
    this.coveragePct = Math.min(100, Math.round(((pairSum / Math.max(1, pairs)) / 10.5) * 100));

    return this.events;
  }

  _recomputeMeshLinks() {
    const m = this.mission;
    const range = this.rules.radioBlackout ? m.commsRange : 30.0;
    this.meshLinks = [];

    // BFS from Arctic Icebreaker through local peer-to-peer drone relays
    const connected = new Set();
    const queue = [];
    for (const d of this.drones) {
      const shipDist = Math.hypot(d.x - m.shipPos.x, d.z - m.shipPos.z);
      if (shipDist <= range * 1.15) {
        connected.add(d.id);
        queue.push(d);
        this.meshLinks.push({
          ax: m.shipPos.x,
          ay: 1.2,
          az: m.shipPos.z,
          bx: d.x,
          by: d.y,
          bz: d.z,
          isShipLink: true,
        });
      }
    }

    while (queue.length > 0) {
      const curr = queue.shift();
      for (const other of this.drones) {
        if (other.id === curr.id) continue;
        const dist = Math.hypot(curr.x - other.x, curr.z - other.z);
        if (dist <= range) {
          if (curr.id < other.id) {
            this.meshLinks.push({
              ax: curr.x,
              ay: curr.y,
              az: curr.z,
              bx: other.x,
              by: other.y,
              bz: other.z,
              isShipLink: false,
            });
          }
          if (!connected.has(other.id)) {
            connected.add(other.id);
            queue.push(other);
          }
        }
      }
    }

    for (const d of this.drones) {
      d.connectedToShip = connected.has(d.id);
    }
    this.meshConnectivityPct = Math.round((connected.size / this.drones.length) * 100);
  }
}

export function explainEchoByDepth(missionId, depth = 'curious') {
  const m = getEchoMission(missionId);
  const tier = m.depthExplain[depth] ? depth : 'curious';
  return {
    tier,
    ...m.depthExplain[tier],
  };
}
