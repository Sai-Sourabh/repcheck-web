// The RepCheck wordmark: the H is a barbell. Takes the text colour (currentColor).
export default function Wordmark({ className = '', title = 'RepCheck' }) {
  return (
    <svg viewBox="0 0 1136 154" className={className} fill="none" stroke="currentColor" strokeWidth="19"
      strokeLinecap="round" strokeLinejoin="miter" role="img" aria-label={title}>
      <path d="M10.5 143V10.5H72Q88 10.5 88 26V44.5Q88 60 72 60H10.5M40 60L86 142"/>
      <path d="M216 10.5H139.5V143H216M139.5 76.5H178"/>
      <path d="M270.5 143V10.5H333Q348 10.5 348 26V69Q348 85 333 85H270.5"/>
      <path d="M471 10.5H431L395.5 55V98L431 143H471"/>
      <path d="M547.5 76H716.5"/>
      <path d="M547.5 27.5V123.5M716.5 27.5V123.5"/>
      <path strokeWidth="15" d="M524 44.5V108.5M740 44.5V108.5M503 65.5V84.5M761 65.5V84.5"/>
      <path d="M880 10.5H803.5V143H880M803.5 76.5H842"/>
      <path d="M989 10.5H949L913.5 55V98L949 143H989"/>
      <path d="M1047.5 10.5V143M1125 10.5L1047.5 76.5L1125 143"/>
    </svg>
  )
}
