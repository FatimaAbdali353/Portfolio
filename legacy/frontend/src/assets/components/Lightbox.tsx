import "./Lightbox.css";

interface Props {
  images: string[];
  current: number;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
}

export default function Lightbox({
  images,
  current,
  onClose,
  onNext,
  onPrev,
}: Props) {
  return (
    <div className="lightbox-overlay">
      <button className="lightbox-close" onClick={onClose}>
        ✕
      </button>

      <button className="lightbox-arrow left" onClick={onPrev}>
        ←
      </button>

      <img
        src={images[current]}
        alt=""
        className="lightbox-image"
      />

      <button className="lightbox-arrow right" onClick={onNext}>
        →
      </button>

      <div className="lightbox-counter">
        {current + 1} / {images.length}
      </div>
    </div>
  );
}