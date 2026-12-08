import { type Meta, type StoryObj } from "../story-types";
import { CartSummary, type CartSummaryProps } from "./CartSummary";

const meta = {
  title: "Cart/CartSummary",
  component: CartSummary,
  tags: ["autodocs"],
  args: { subtotalCents: 25000, itemCount: 2, anyUnavailable: false, anyPriceUpdated: false },
} satisfies Meta<CartSummaryProps>;
export default meta;
type Story = StoryObj<CartSummaryProps>;

export const Default: Story = {};
export const Notices: Story = { args: { anyUnavailable: true, anyPriceUpdated: true } };
