import { focusFirstControl, type Meta, type StoryObj } from "../story-types";
import { CartContents, type CartContentsProps } from "./CartContents";
import { cart, emptyCart, failAction, mixedCart, okAction } from "./fixtures";

const meta = {
  title: "Cart/CartContents",
  component: CartContents,
  tags: ["autodocs"],
  args: { cart, updateAction: okAction, removeAction: okAction },
} satisfies Meta<CartContentsProps>;
export default meta;
type Story = StoryObj<CartContentsProps>;

export const Default: Story = {};
export const Empty: Story = { args: { cart: emptyCart } };
export const UnavailableAndPriceUpdated: Story = { args: { cart: mixedCart } };
export const Error: Story = { args: { updateAction: failAction, removeAction: failAction } };
export const Focus: Story = { play: focusFirstControl };
