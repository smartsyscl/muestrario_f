export default function LampArt() {
  return <svg viewBox="0 0 320 250" role="img" aria-label="Ilustración decorativa de una lámpara">
    <defs>
      <linearGradient id="art-shade" x1="0" x2="1">
        <stop stopColor="#a94f77" /><stop offset=".48" stopColor="#f0b5d7" /><stop offset="1" stopColor="#a65c84" />
      </linearGradient>
      <linearGradient id="art-base" x1="0" x2="1">
        <stop stopColor="#5b3845" /><stop offset=".48" stopColor="#aa7184" /><stop offset="1" stopColor="#583544" />
      </linearGradient>
      <clipPath id="art-clip"><path d="M110 42 Q160 33 210 42 L229 112 Q160 124 91 112Z" /></clipPath>
    </defs>
    <ellipse cx="160" cy="222" rx="102" ry="12" fill="#80596a" opacity=".18" />
    <path d="M106 211 Q160 201 214 211 L214 224 Q160 235 106 224Z" fill="#b68291" />
    <ellipse cx="160" cy="211" rx="54" ry="9" fill="#e1b5c1" />
    <path d="M141 203 Q146 195 152 192 L155 151 H165 L168 192 Q177 198 179 203 Q180 211 160 211 Q140 211 141 203Z" fill="url(#art-base)" />
    <path d="M157 109 H163 V158 H157Z" fill="#77475b" />
    <path d="M110 42 Q160 33 210 42 L229 112 Q160 124 91 112Z" fill="url(#art-shade)" />
    <g clipPath="url(#art-clip)" stroke="#713b61" strokeOpacity=".25" strokeWidth="1.5">
      {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${111 + i * 7} 35 L${92 + i * 9.7} 122`} />)}
    </g>
    <ellipse cx="160" cy="42" rx="50" ry="6" fill="#e6a5c9" stroke="#ad6c91" />
    <path d="M91 112 Q160 124 229 112" fill="none" stroke="#9f557a" strokeWidth="2" />
  </svg>;
}
