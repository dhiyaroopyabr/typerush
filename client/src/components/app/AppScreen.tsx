"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { Header } from "@/components/common/Header";
import { CopyIcon, LogOutIcon } from "@/components/common/Icons";
import { LandingHero } from "@/components/lobby/LandingHero";
import { LobbyPanel } from "@/components/lobby/LobbyPanel";
import { RoomWaitingView } from "@/components/lobby/RoomWaitingView";
import { RaceArena } from "@/components/race/RaceArena";
import { RaceSidebar } from "@/components/race/RaceSidebar";
import { RaceHistory } from "@/components/leaderboard/RaceHistory";
import { useTypeRush } from "@/components/app/TypeRushProvider";
import { TRANSITION_FAST } from "@/utils/motion";

export function AppScreen() {
  const pathname = usePathname();
  const { roomState, connected, typing, typingActive } = useTypeRush();
  const isLiveRaceView = Boolean(roomState.room && roomState.room.status !== "waiting");
  const isLandingView = !roomState.room && pathname === "/";

  return (
    <main
      className={`min-h-screen px-4 py-6 sm:px-6 sm:py-8 ${
        isLandingView ? "landing-app" : ""
      }`}
    >
      <div className={`mx-auto ${isLandingView ? "max-w-6xl" : "max-w-5xl"}`}>
        <Header />

        <AnimatePresence mode="wait">
          {!roomState.room ? (
            <motion.div
              key={isLandingView ? "view-landing" : "view-lobby"}
              initial={isLandingView ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isLandingView ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={TRANSITION_FAST}
              className={isLandingView ? "landing-screen-container" : undefined}
            >
              {isLandingView ? (
                <LandingHero />
              ) : (
                <LobbyPanel
                  connected={connected}
                  busy={roomState.busy}
                  name={roomState.name}
                  code={roomState.code}
                  error={roomState.error}
                  notice={roomState.notice}
                  publicRooms={roomState.publicRooms}
                  onNameChange={roomState.setName}
                  onCodeChange={roomState.setCode}
                  onCreate={() => roomState.createRoom(connected)}
                  onJoin={(targetCode) => roomState.joinRoom(connected, targetCode)}
                  onSpectate={roomState.spectateRoom}
                />
              )}
            </motion.div>
          ) : (
            <motion.div
              key="view-room"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={TRANSITION_FAST}
              className={
                isLiveRaceView
                  ? "space-y-5"
                  : "grid gap-5 lg:grid-cols-[1.6fr_1fr]"
              }
            >
              <section
                className={
                  isLiveRaceView
                    ? "mx-auto max-w-4xl"
                    : "panel rounded-card p-5 sm:p-7"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-ink/10 bg-surface px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                        Room code
                      </p>
                      <p className="font-mono text-xl font-bold tracking-[0.2em] text-accent">
                        {roomState.room.code}
                      </p>
                    </div>
                    <span className="hidden h-7 w-px bg-ink/10 sm:inline-block" />
                    <p className="font-mono text-xs text-ink-muted">
                      {roomState.room.playerCount}/{roomState.room.maxPlayers} players ·{" "}
                      {roomState.room.spectatorCount} spectators
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                      onClick={roomState.copyInvite}
                    >
                      <CopyIcon width={13} height={13} />
                      Copy link
                    </button>
                    <button
                      className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                      onClick={roomState.leaveRoom}
                    >
                      <LogOutIcon width={13} height={13} />
                      Leave
                    </button>
                  </div>
                </div>

                {roomState.room.status === "waiting" ? (
                  <RoomWaitingView
                    room={roomState.room}
                    myPlayer={roomState.myPlayer}
                    passageOptions={roomState.passageOptions}
                    onReadyChange={roomState.updateReadyStatus}
                    onConfigure={roomState.configureRoom}
                    onStartRace={roomState.startRace}
                  />
                ) : (
                  <RaceArena
                    room={roomState.room}
                    myPlayer={roomState.myPlayer}
                    typedText={typing.typedText}
                    typingActive={typingActive}
                    isSpectator={roomState.isSpectator}
                    countdown={roomState.countdown}
                    finishCountdown={roomState.finishCountdown}
                    timeTrialLeft={roomState.timeTrialLeft}
                    elapsedMs={roomState.elapsedMs}
                    notice={roomState.notice}
                    results={roomState.results}
                    progressUpdates={roomState.progressUpdates}
                    inputRef={typing.inputRef}
                    onTyping={typing.handleTyping}
                    onTypingKeyDown={typing.handleKeyDown}
                  />
                )}

                {roomState.notice && (
                  <p className="mt-4 text-center font-mono text-xs text-ink-muted">
                    {roomState.notice}
                  </p>
                )}

                {roomState.error && (
                  <p
                    role="alert"
                    className="mt-3 rounded-control border border-danger/35 bg-danger/10 p-3 text-sm text-[#f29aa3]"
                  >
                    {roomState.error}
                  </p>
                )}
              </section>

              {!isLiveRaceView && (
                <RaceSidebar
                  room={roomState.room}
                  isSpectator={roomState.isSpectator}
                  onSpectate={roomState.spectateRoom}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!isLandingView && !isLiveRaceView && (
          <RaceHistory history={roomState.history} />
        )}

        {!isLandingView && (
          <footer className="mt-10 border-t border-ink/10 pt-5 text-center font-mono text-[11px] text-ink-dim">
            typerush · next.js · node.js · socket.io
          </footer>
        )}
      </div>
    </main>
  );
}
