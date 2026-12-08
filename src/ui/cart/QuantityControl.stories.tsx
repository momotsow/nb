import { focusFirstControl, type Meta, type StoryObj } from "../story-types";
import { noopFormAction } from "./fixtures";
import { QuantityControl, type QuantityControlProps } from "./QuantityControl";

const meta = {
  title: "Cart/QuantityControl",
  component: QuantityControl,
  tags: ["autodocs"],
  args: {
    variantId: "v1",
    quantity: 2,
    label: "Sample candle, Small",
    formAction: noopFormAction,
  },
} satisfies Meta<QuantityControlProps>;
export default meta;
type Story = StoryObj<QuantityControlProps>;

export const Default: Story = {};
export const Disabled: Story = { args: { pending: true } };
export const Focus: Story = { play: focusFirstControl };
