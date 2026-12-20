import { useState } from "react";
import { keyOf, parseChoice, type Choice } from "../data/model/responses/market_preview";
import { market } from "./market_preview_store";
import { useMarket } from "./use_market";

export function choiceLink(choice: Choice) {
  return market + "/item/" + keyOf(choice);
}

export function useChoice() {
  const { param } = useMarket();
  const [selected, select] = useState<Choice>();
  return [selected ?? parseChoice(param), select] as const;
}
