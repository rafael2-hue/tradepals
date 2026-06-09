/**
 * The hero phone with three floating image cards drifting gently up and down.
 * Each card's usage caption sits INSIDE the image, in white, over a soft dark
 * gradient at the bottom — so the text never lands on the phone or whitespace.
 * Positioning sits on the outer wrapper; the float animation sits on an inner
 * wrapper so the two transforms never fight.
 */
type Card = {
  image: string;
  alt: string;
  caption: string;
  /** position relative to the phone container */
  pos: string;
  /** float animation class (staggered) */
  float: string;
};

const CARDS: Card[] = [
  {
    image: "/environments/ev-charger.jpg",
    alt: "Electrician's EV charger installation",
    caption: "Quote a new EV charger in seconds",
    pos: "left-[-16%] top-[3%]",
    float: "animate-float-a",
  },
  {
    image: "/environments/solar.jpg",
    alt: "Solar panel installation on a roof",
    caption: "Send the invoice before you climb down",
    pos: "right-[-14%] top-1/2 -translate-y-1/2",
    float: "animate-float-b",
  },
  {
    image: "/environments/fuse-board.jpg",
    alt: "Electrician testing a fuse board",
    caption: "Certify the work before you leave",
    pos: "left-[-16%] bottom-[3%]",
    float: "animate-float-c",
  },
];

export default function EnvironmentCards() {
  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[400px] lg:mx-0 lg:ml-auto">
      {/* the phone (same angled mockup as before) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/mockups/home-mockup.png"
        alt="The TradePals app dashboard"
        className="block w-full"
      />

      {/* floating image cards with the caption set inside each image */}
      {CARDS.map((c, i) => (
        <div key={i} className={`absolute ${c.pos}`}>
          <div className={c.float}>
            <div className="relative h-[130px] w-[158px] overflow-hidden rounded-[26px] shadow-[0_8px_22px_-10px_rgba(13,13,13,0.30)] sm:h-[158px] sm:w-[192px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.image}
                alt={c.alt}
                className="absolute inset-0 h-full w-full object-cover"
              />
              {/* soft gradient so the white caption stays readable */}
              <div className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
              <p className="absolute inset-x-0 bottom-0 px-3 pb-2.5 text-left text-[12px] font-medium leading-snug text-white sm:text-[13px]">
                {c.caption}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
