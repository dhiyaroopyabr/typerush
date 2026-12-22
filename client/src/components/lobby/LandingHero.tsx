"use client";

import Link from "next/link";
import KeycapOrb, { type Keycap } from "@/components/common/KeycapOrb";
import { TypingAnimation } from "@/components/common/TypingAnimation";

const HERO_KEYCAPS: Keycap[] = [
  { label: "T", finish: "ink", hotkey: "t" },
  { label: "Y", finish: "ash", hotkey: "y" },
  { label: "P", finish: "cobalt", hotkey: "p" },
  { label: "E", finish: "ink", hotkey: "e" },
  { label: "R", finish: "lime", hotkey: "r" },
  { label: "U", finish: "ash", hotkey: "u" },
  { label: "S", finish: "cobalt", hotkey: "s" },
  { label: "H", finish: "ink", hotkey: "h" },
  { label: "↵", finish: "glass", hotkey: "Enter" }
];

export function LandingHero() {
  return (
    <div className="landing-page">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-main">
          <p className="landing-kicker">
            <span className="landing-live-dot" />
            Multiplayer typing arena
          </p>
          <TypingAnimation id="landing-title" text="TYPERUSH" duration={200} />
          <p className="landing-tagline">
            Every keystroke
            <br />
            <span>moves you closer.</span>
          </p>
          <p className="landing-description">
            No account needed. Pick a name, create or join a room, and race live against your
            friends.
          </p>
          <div className="landing-hero-actions">
            <Link className="landing-cta" href="/play">
              <span className="landing-cta-label">Start a race</span>
            </Link>
            <span className="landing-cta-note">CREATE A ROOM OR JOIN THE GRID</span>
          </div>
          <div className="landing-quick-facts" aria-label="Race features">
            <div>
              <strong>05</strong>
              <span>race formats</span>
            </div>
            <div>
              <strong>04</strong>
              <span>typing tracks</span>
            </div>
            <div>
              <strong>08</strong>
              <span>racers per room</span>
            </div>
          </div>
        </div>

        <div className="landing-hero-art">
          <div className="landing-art-orbit landing-art-orbit-one" aria-hidden="true" />
          <div className="landing-art-orbit landing-art-orbit-two" aria-hidden="true" />
          <KeycapOrb
            keys={HERO_KEYCAPS}
            palette={{
              ink: { cap: "#26282b", legend: "#f5f5f0" },
              ash: { cap: "#73777b", legend: "#f5f5f0" },
              glass: { cap: "#f2cd3a", legend: "#292a2b" },
              cobalt: { cap: "#d5ad20", legend: "#292a2b" },
              lime: { cap: "#d7ddd6", legend: "#292a2b" }
            }}
            background="#323437"
            glow="#d5ad20"
            rings={9}
            scale={0.88}
            speed={0.22}
            height="clamp(420px, 56vw, 680px)"
            className="landing-orb"
            aria-label="Interactive TypeRush keycap orb. Drag to spin it, or focus it and type."
          />
        </div>
      </section>
    </div>
  );
}
