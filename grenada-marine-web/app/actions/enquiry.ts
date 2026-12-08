"use server";

import { deliver } from "@/lib/delivery";
import { type EnquiryField, type EnquiryState, enquiryTopics } from "@/lib/enquiry";
import { type FieldErrors, isBot, isEmail, isPhone, required, str } from "@/lib/validation";

export async function submitEnquiry(
  _prev: EnquiryState,
  form: FormData,
): Promise<EnquiryState> {
  const values = {
    name: str(form, "name", 120),
    email: str(form, "email", 200),
    phone: str(form, "phone", 40),
    topic: str(form, "topic", 60),
    vessel: str(form, "vessel", 200),
    message: str(form, "message", 4000),
  };

  // Silently accept bot submissions without delivering them.
  if (isBot(form)) return { status: "sent", name: values.name };

  const errors: FieldErrors<EnquiryField> = {};
  if (!required(values.name)) errors.name = "Please tell us your name.";
  if (!isEmail(values.email)) errors.email = "Please enter a valid email address so we can reply.";
  if (values.phone && !isPhone(values.phone))
    errors.phone = "That doesn't look like a phone number. Include the country code if you can.";
  if (!(enquiryTopics as readonly string[]).includes(values.topic))
    errors.topic = "Please choose what your enquiry is about.";
  if (values.message.length < 10)
    errors.message = "Please add a little more detail about your boat or what you need.";

  if (Object.keys(errors).length > 0) return { status: "invalid", errors, values };

  const result = await deliver(values.topic === "Boats for sale" ? "vessel-enquiry" : "enquiry", values);
  if (result.status === "delivered") return { status: "sent", name: values.name };
  if (result.status === "not-configured") return { status: "not-configured", values };
  console.error("[enquiry] delivery failed:", result.message);
  return { status: "failed", values };
}
