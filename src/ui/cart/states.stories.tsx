import { type Meta, type StoryObj } from "../story-types";
import { CartLoadError } from "./CartLoadError";
import { MaxQuantityNotice } from "./MaxQuantityNotice";

export default {
  title: "Cart/States",
  component: CartLoadError,
  tags: ["autodocs"],
} satisfies Meta<Record<string, never>>;

export const LoadError: StoryObj<Record<string, never>> = {};
export const MaxQuantity: StoryObj<Record<string, never>> = {
  render: () => <MaxQuantityNotice />,
};
