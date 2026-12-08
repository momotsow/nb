import { focusFirstControl, type Meta, type StoryObj } from "../story-types";
import { AddToCartButton, type AddToCartButtonProps } from "./AddToCartButton";
import { okAction } from "./fixtures";

const meta = {
  title: "Cart/AddToCartButton",
  component: AddToCartButton,
  tags: ["autodocs"],
  args: { variantId: "v1", action: okAction },
} satisfies Meta<AddToCartButtonProps>;
export default meta;
type Story = StoryObj<AddToCartButtonProps>;

export const Default: Story = {};
export const Disabled: Story = {
  args: { disabledReason: "This option is out of stock.", action: okAction },
};
export const Focus: Story = { play: focusFirstControl };
