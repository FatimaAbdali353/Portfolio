import { useEffect } from "react";
import "./MouseGlow.css";

export default function MouseGlow() {

  useEffect(() => {

    const move = (e: MouseEvent) => {
      document.documentElement.style.setProperty(
        "--mouse-x",
        `${e.clientX}px`
      );

      document.documentElement.style.setProperty(
        "--mouse-y",
        `${e.clientY}px`
      );
    };


    window.addEventListener("mousemove", move);

    return () => {
      window.removeEventListener("mousemove", move);
    };

  }, []);


  return <div className="mouse-glow"></div>;
}