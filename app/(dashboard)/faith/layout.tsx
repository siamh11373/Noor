/** Locks Faith to the viewport on xl+ (no document growth / horizontal bleed). Nav uses h-20 from sm up. */
export default function FaithLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0 w-full max-w-full overflow-x-clip xl:h-[calc(100dvh-5rem)] xl:max-h-[calc(100dvh-5rem)] xl:overflow-hidden">
      {children}
    </div>
  )
}
