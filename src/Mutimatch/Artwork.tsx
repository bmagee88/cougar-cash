import React from "react";
import type { Bucket } from "./activity";

export function BrandMark() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect x="4" y="6" width="29" height="32" rx="7" transform="rotate(-13 18 22)" fill="#b7a2ff" />
      <rect x="11" y="6" width="29" height="33" rx="7" transform="rotate(9 26 22)" fill="#6d49eb" stroke="white" strokeWidth="2" />
      <path d="m19 22 4 5 10-9" stroke="white" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MultiMatchIllustration() {
  return (
    <svg className="mm-illustration" viewBox="0 0 276 130" fill="none" aria-hidden="true"
      strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#825bee" strokeWidth="4">
        <path d="M102 31Q51 30 46 71m-9-12 9 12 12-9M138 49v24m-10-10 10 10 10-10M174 31q51-1 56 40m-12-9 12 9 9-12" />
      </g>
      <g transform="rotate(-5 138 29)" stroke="#473781" strokeWidth="2.8">
        <rect x="96" y="10" width="84" height="42" rx="12" fill="#6944db" />
        <rect x="96" y="6" width="84" height="42" rx="12" fill="#b49aff" />
        <path d="M103 17q1-5 7-5h48" stroke="#e6ddff" strokeWidth="3" />
        <path d="M107 22h.1m6 0h.1M107 28h.1m6 0h.1M107 34h.1m6 0h.1" stroke="#6546b6" strokeWidth="3.5" />
        <path d="m143 11 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" fill="#ffcf4d" strokeWidth="2.4" />
      </g>
      <path d="m164 32 31 15-14 4 9 15-8 5-9-16-9 10Z" fill="white" stroke="#473781" strokeWidth="2.8" />
      <path d="M26 25q2 10 11 12-9 2-11 12-2-10-11-12 9-2 11-12Zm226 17q1 7 8 9-7 2-8 9-2-7-9-9 7-2 9-9Z"
        fill="#ffce48" stroke="#e4981f" strokeWidth="1.8" />
      <path d="m73 18-5-8m14 6 1-10m126 12 4-9m5 16 9-4" stroke="#ab91fa" strokeWidth="3.5" />
      {[
        { x: 46, tilt: -5, front: "#81b7ff", back: "#477fdf" },
        { x: 138, tilt: 0, front: "#60d6a9", back: "#29ac83" },
        { x: 230, tilt: 5, front: "#ffb86c", back: "#f08a39" },
      ].map(({ x, tilt, front, back }) => (
        <g key={x} transform={`translate(${x} 99)`}>
          <ellipse cy="23" rx="34" ry="5" fill="#e2dcfa" />
          <g transform={`rotate(${tilt})`} stroke="#473781" strokeWidth="2.6">
            <rect x="-33" y="-19" width="66" height="14" rx="7" fill={back} />
            <path d="M-30-11h60l-4 25q-1 6-8 6h-36q-7 0-8-6Z" fill={front} />
            <path d="m-23-5 2 12" stroke="white" opacity=".55" strokeWidth="3" />
            <path d="m-9 3 6 6L10-3" stroke="white" strokeWidth="5" />
          </g>
        </g>
      ))}
    </svg>
  );
}

export function ProgramMark({ program, index }: { program: Bucket["program"]; index: number }) {
  if (!program) return <span aria-hidden="true" className="mm-letter">{"ABCDEFGHIJ"[index]}</span>;
  if (program === "chrome") {
    return (
      <svg className="mm-program" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#ee4438" d="M4.08 12.5A23 23 0 0 1 43.92 12.5H24L14 30Z" />
        <path fill="#fbbc04" d="M43.92 12.5A23 23 0 0 1 24 47l10-17-10-17.5Z" />
        <path fill="#20a45c" d="M24 47A23 23 0 0 1 4.08 12.5L14 30h20Z" />
        <circle cx="24" cy="24" r="10.4" fill="#3283ee" stroke="white" strokeWidth="2.3" />
      </svg>
    );
  }
  const word = program === "word";
  return (
    <svg className="mm-program" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="12" y="3" width="34" height="42" rx="3" fill={word ? "#183d9d" : "#155d42"} />
      <path d="M12 6q0-3 3-3h28q3 0 3 3v9H12Z" fill={word ? "#4b9bfa" : "#39c488"} />
      <path d="M12 14h34v10H12Z" fill={word ? "#2872dc" : "#20a86a"} />
      <path d="M12 24h34v11H12Z" fill={word ? "#2250bc" : "#108454"} />
      {!word && <path d="M29 3h13v32H29Z" fill="#064c32" opacity=".23" transform="translate(-4 0)" />}
      <rect x="2" y="12" width="28" height="28" rx="3" fill="#081736" opacity=".25" />
      <rect x="1" y="10" width="27" height="27" rx="3" fill={word ? "#1754c1" : "#097143"} />
      <text x="14.5" y="30" fill="white" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="18">{word ? "W" : "X"}</text>
    </svg>
  );
}

const colors: Record<string, string> = {
  ".docx": "#4584ee", ".pdf": "#f15c66", ".xlsx": "#28b478", ".jpg": "#ab6be6",
  ".txt": "#7b8ca8", ".csv": "#14afa6", ".png": "#f69a3e", ".rtf": "#7371e8",
};

export function FileMark({ item }: { item: string }) {
  return (
    <svg className="mm-file" viewBox="0 0 24 28" aria-hidden="true" fill="none">
      <path d="M5 1h9l8 8v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" fill={colors[item]} />
      <path d="M14 1v6a2 2 0 0 0 2 2h6" fill="white" opacity=".55" />
      <g stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {item === ".png" || item === ".jpg" ? (
          <><circle cx="9" cy="14" r="1.2" fill="white" stroke="none" /><path d="m6 21 4-4 2 2 3-4 3 6Z" /></>
        ) : item === ".xlsx" || item === ".csv" ? (
          <path d="M7 13h10v9H7Zm0 4.5h10M12 13v9" />
        ) : (
          <path d="M7 13h10M7 17h10M7 21h6" />
        )}
      </g>
    </svg>
  );
}

export function EmptyFolder() {
  return (
    <svg className="mm-folder" viewBox="0 0 84 72" fill="none" aria-hidden="true">
      <ellipse cx="42" cy="64" rx="32" ry="4" fill="currentColor" opacity=".09" />
      <path d="M9 55V18q0-6 6-6h15q3 0 6 4l4 4h26q6 0 6 6v29q0 6-6 6H15q-6 0-6-6Z" fill="var(--mm-back)" />
      <rect x="16" y="23" width="51" height="32" rx="4" fill="white" />
      <path d="M15 34q1-6 7-6h50q6 0 5 6l-5 22q-1 6-7 6H15q-7 0-6-6Z" fill="var(--mm-front)" />
      <path d="M44 38v14m-7-7h14" stroke="white" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
