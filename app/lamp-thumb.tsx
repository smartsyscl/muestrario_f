'use client';

import { useId } from 'react';

export default function LampThumb({ model, tones }: { model: string; tones: { hex: string }[] }) {
  const clip = useId();
  const shade = model === 'base-conica' ? 'M27 18H53L65 43H15Z'
    : model === 'techo' ? 'M17 27Q40 23 63 27V49Q40 53 17 49Z'
    : 'M19 19Q40 15 61 19V43Q40 47 19 43Z';
  return <svg className="lamp-thumb" viewBox="0 0 80 80" aria-hidden="true">
    <defs><clipPath id={clip}><path d={shade} /></clipPath></defs>
    {model === 'techo' ? <path d="M40 5V27" stroke="#68554b" strokeWidth="1.5" />
      : <g fill="#9a7758" stroke="#68554b" strokeWidth="1.2">
        <path d={model === 'pie' ? 'M38 42H42V68H38Z' : 'M38 42H42V61H38Z'} />
        <path d={model === 'pie' ? 'M25 68Q40 64 55 68V71H25Z' : 'M27 61Q40 57 53 61V65H27Z'} />
      </g>}
    <g clipPath={`url(#${clip})`}>
      {tones.map((tone, index) => <rect key={index} x={14 + index * 52 / tones.length}
        y="14" width={52 / tones.length + .5} height="40" fill={tone.hex} />)}
    </g>
    <path d={shade} fill="none" stroke="#68554b" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>;
}
