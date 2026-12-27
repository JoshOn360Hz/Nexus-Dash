import { createElement } from "react";
import { Cctv } from "lucide-react";

function brand(file: string) {
  return function PluginLogo() {
    return createElement("img", {
      src: "/brands/" + file,
      alt: "",
      draggable: false,
    });
  };
}
export const marks = {
  HA: brand("HA.png"),
  HB: brand("HB.png"),
  SB: brand("SB.jpg"),
  Protect: brand("Protect.png"),
  Gateway: Cctv,
};
