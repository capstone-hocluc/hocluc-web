import { useId } from 'react'
import type { SubjectStyle } from './course-subjects'
import { MARK_BODY, MARK_HEAD, MARK_WING } from './hocluc-mark'
import Icon from './Icon'

// The backdrop behind a teacher's cut-out: a halo in the subject's colour, the HọcLực mark rising on the
// right in brand blue, and on the left the subject's icon with a dashed flight line, like the hero.
export default function TeacherStageArt({ subject }: { subject: SubjectStyle }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const glow = `teacher-glow-${uid}`
  const body = `teacher-mark-body-${uid}`
  const head = `teacher-mark-head-${uid}`

  return (
    <>
      <svg
        aria-hidden="true"
        className="teacher-stage-art"
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={subject.tone} stopOpacity="0.26" />
            <stop offset="1" stopColor={subject.tone} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={body} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#0b3a82" />
            <stop offset="1" stopColor="#1e88ff" />
          </linearGradient>
          <radialGradient id={head} cx="0.35" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#e3f1ff" />
            <stop offset="1" stopColor="#7cc8ff" />
          </radialGradient>
        </defs>

        <ellipse cx="200" cy="300" rx="170" ry="26" fill={subject.tone} opacity="0.12" />
        <circle cx="200" cy="200" r="150" fill={`url(#${glow})`} />
        <circle
          cx="200"
          cy="200"
          r="124"
          fill="none"
          stroke={subject.tone}
          strokeOpacity="0.32"
          strokeWidth="2"
          strokeDasharray="1 9"
          strokeLinecap="round"
        />

        <g transform="translate(236 50) scale(0.48)" className="teacher-stage-mark">
          <path transform="translate(30 -20) rotate(4 190 230)" fill={subject.tone} opacity="0.16" d={MARK_BODY} />
          <path transform="translate(14 -8)" fill="#7cc8ff" opacity="0.45" d={MARK_BODY} />
          <path fill="#9bd8fd" opacity="0.85" d={MARK_WING} />
          <path fill={`url(#${body})`} opacity="0.88" d={MARK_BODY} />
          <circle {...MARK_HEAD} fill={`url(#${head})`} />
        </g>

        <g fill="#1e88ff" opacity="0.3">
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <circle key={`${row}-${col}`} cx={30 + col * 13} cy={72 + row * 13} r="2.2" />
            ))
          )}
        </g>
        <path
          d="M14 286 C 40 238, 38 186, 84 158 S 126 120, 118 92"
          fill="none"
          stroke={subject.tone}
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />
        <path d="M110 84 l14 2 l-8 11 z" fill={subject.tone} opacity="0.7" />
      </svg>
      <span className="teacher-stage-icon" style={{ color: subject.tone }} aria-hidden="true">
        <Icon name={subject.icon} />
      </span>
    </>
  )
}
