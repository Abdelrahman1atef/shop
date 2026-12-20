import { useState } from "react";
export function Photo({
  image,
  sheet = "products",
}: {
  image: string | number;
  sheet?: "products" | "studio" | "macro";
}) {
  const [loaded, setLoaded] = useState("");
  const src =
    typeof image === "string"
      ? image
      : `${import.meta.env.BASE_URL}${sheet}.png`;
  const ready = loaded === src;
  return (
    <span
      aria-hidden="true"
      className={
        "photo" +
        (typeof image === "string" ? " uploaded" : "") +
        (ready ? "" : " photo-loading")
      }
    >
      <img
        key={src}
        src={src}
        alt=""
        onLoad={() => setLoaded(src)}
        onError={() => setLoaded("")}
        style={
          typeof image === "number"
            ? {
                transform:
                  "translate(" +
                  -(image % 4) * 25 +
                  "%, " +
                  (-Math.floor(image / 4) * 100) / 3 +
                  "%)",
              }
            : undefined
        }
      />
    </span>
  );
}
