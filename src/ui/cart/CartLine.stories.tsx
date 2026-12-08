import { focusFirstControl, type Meta, type StoryObj } from "../story-types";
import { CartLine, type CartLineProps } from "./CartLine";
import { line, noopFormAction, priceUpdatedLine, unavailableLine } from "./fixtures";

const meta = {
  title: "Cart/CartLine",
  component: CartLine,
  tags: ["autodocs"],
  args: { line, updateFormAction: noopFormAction, removeFormAction: noopFormAction },
} satisfies Meta<CartLineProps>;
export default meta;
type Story = StoryObj<CartLineProps>;

export const Default: Story = {};
export const PriceUpdated: Story = { args: { line: priceUpdatedLine } };
export const Disabled: Story = { args: { line: unavailableLine } };
export const Pending: Story = { args: { pending: true } };
export const Focus: Story = { play: focusFirstControl };
