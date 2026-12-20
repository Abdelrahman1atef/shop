import type { Product } from "../../../../../shared/domain/shop";
import type { Selection } from "../../../../../shared/domain/options";

type Description = {
  summary: string;
  contents: string;
  features: [string, string][];
};
export function productInfo(p: Product, selection: Selection): Description {
  if (selection.Shade && p.name === "Filtek Universal Composite A2")
    return {
      summary:
        "A light-cured universal composite in your choice of shade and dispensing format.",
      contents: selection["Delivery format"] ?? "One sales unit",
      features: [
        ["Material", "Resin composite"],
        ["Cure type", "Light cure"],
      ],
    };
  if (selection["Glove size"] && p.name === "Nitrile Examination Gloves • 100")
    return {
      summary:
        "Nitrile examination gloves. Choose the fit for your practice.",
      contents: "100 gloves per box",
      features: [
        ["Material", "Nitrile"],
        ["Color", "Blue"],
      ],
    };
  if (
    selection["Tip size / taper"] &&
    ["NiTi Files 25 mm", "Rotary Files • Set of 5"].includes(p.name)
  )
    return {
      summary:
        "Rotary endodontic files with a choice of tip size and taper. Select an assortment or a single specification for the set.",
      contents: p.name.endsWith("Set of 5")
        ? "Five rotary files"
        : "Rotary file pack",
      features: [
        ["Instrument type", "Rotary file"],
        ...(/25 mm/.test(p.name)
          ? [["File length", "25 mm"] as [string, string]]
          : []),
      ],
    };
  if (selection["Head size"] && p.name === "High Speed Handpiece")
    return {
      summary:
        "An air-driven high-speed handpiece. Match the connection to your dental unit before ordering.",
      contents: "One high-speed handpiece",
      features: [["Drive", "Air turbine"]],
    };
  if (selection["Setting time"] && p.name === "Silicone Impression Putty")
    return {
      summary:
        "A two-part silicone putty for dental impressions. Choose the setting time for your order.",
      contents: "Base and catalyst tubs with measuring scoop",
      features: [
        ["Material", "Silicone"],
        ["Consistency", "Putty"],
      ],
    };
  if (selection["Mirror size"] && p.name === "Mirror & Probe Set")
    return {
      summary:
        "A paired examination set with a dental mirror and an angled probe.",
      contents: "One mirror and one probe",
      features: [["Set size", "2 instruments"]],
    };
  if (selection.Arch && p.name === "Extraction Forceps • Set of 3")
    return {
      summary:
        "A set of three dental extraction forceps. Choose the upper or lower arch set.",
      contents: "Three extraction forceps",
      features: [["Set size", "3 instruments"]],
    };
  if (selection["Bracket style"] && p.name === "Orthodontic Study Model")
    return {
      summary: "A two-arch orthodontic model for demonstrating bracket styles.",
      contents: "One orthodontic model",
      features: [["Arch", "Upper and lower"]],
    };
  if (selection.Fastening && p.name.startsWith("Surgical Masks • "))
    return {
      summary:
        "Pleated disposable masks for the dental practice. Choose a fastening style and color.",
      contents: p.name.includes("50")
        ? "50 masks per box"
        : p.name.includes("25")
          ? "25 masks per box"
          : "Mask box",
      features: [["Design", "Pleated"]],
    };
  if (selection["Body color"] && p.name === "LED Curing Light")
    return {
      summary: "A cordless LED curing light with a shield and charging base.",
      contents: "Light, shield and charging base",
      features: [
        ["Light source", "LED"],
        ["Power", "Rechargeable"],
      ],
    };
  if (selection.Handpiece && p.name === "Ultrasonic Scaler")
    return {
      summary:
        "A tabletop ultrasonic scaler with a detachable handpiece. Choose the lighting configuration.",
      contents: "Scaler unit and handpiece",
      features: [["Design", "Tabletop"]],
    };
  if (p.category === "Restorative" && p.name === "Adper Single Bond 2")
    return {
      summary:
        "A light-cured dental adhesive supplied in a single refill vial.",
      contents: "One 6 g vial",
      features: [
        ["Adhesive type", "Total etch"],
        ["Cure type", "Light cure"],
      ],
    };
  return { summary: "", contents: "One sales unit", features: [] };
}
