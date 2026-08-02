"use client"

import { motion } from "framer-motion"

export function BackgroundCanvas() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden command-grid-bg">
      {/* Pink / Crimson Ambient Radial Glow */}
      <motion.div
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.25, 0.4, 0.25],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute -top-[20%] left-[20%] w-[600px] h-[600px] rounded-full bg-gradient-to-br from-pink-500/25 via-rose-500/15 to-transparent dark:from-pink-500/20 dark:via-fuchsia-600/10 blur-[140px]"
      />

      {/* Magenta / Red Radial Glow */}
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.2, 0.35, 0.2],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
        className="absolute top-[40%] -right-[10%] w-[650px] h-[650px] rounded-full bg-gradient-to-bl from-fuchsia-600/25 via-pink-600/15 to-transparent dark:from-fuchsia-600/20 dark:via-rose-600/10 blur-[150px]"
      />

      {/* Rose / Crimson Bottom Accent */}
      <motion.div
        animate={{
          opacity: [0.15, 0.3, 0.15],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 2,
        }}
        className="absolute -bottom-[20%] left-[30%] w-[550px] h-[550px] rounded-full bg-gradient-to-t from-rose-500/20 via-pink-500/10 to-transparent dark:from-pink-600/15 dark:via-purple-600/5 blur-[130px]"
      />

      {/* Subtle Scanline Overlay — lighter in light mode */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_50%,rgba(0,0,0,0.04)_51%)] dark:bg-[linear-gradient(to_bottom,transparent_50%,rgba(0,0,0,0.12)_51%)] bg-[length:100%_4px] opacity-25 pointer-events-none" />
    </div>
  )
}
