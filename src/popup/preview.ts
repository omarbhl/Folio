// Vite demo only. These example fields never reach a browser tab or storage.
import { defaultProfile } from "@/shared/defaultProfile";
import type { DetectedField, DetectedUploadField, FolioProfile } from "@/shared/types";

export const profile: FolioProfile = {
  ...defaultProfile,
  personal: {
    ...defaultProfile.personal,
    firstName: "Alex", lastName: "Rivera", email: "alex@example.com", phone: "+1 202 555 0140",
    fullName: "Alex Rivera", address: "12 Example Street", city: "Toronto", postalCode: "M5V 1A1",
    country: "Canada", linkedin: "https://linkedin.com/in/example", github: "https://github.com/example",
    portfolio: "https://example.com"
  },
  documents: ["Product Designer", "Design Lead"].map(name => ({
    ...defaultProfile.documents[0], id: name, name, fileName: name + ".pdf", content: "Preview", mimeType: "application/pdf", size: (name === "Product Designer" ? 248 : 312) * 1024
  }))
};

export const fields: DetectedField[] = ["First name", "Last name", "Email", "Phone", "Full name", "Address", "City", "Postal code", "Country", "LinkedIn", "GitHub", "Portfolio"].map((labelText, index) => ({
  index, labelText, id: String(index), name: labelText, tagName: "input", inputType: "text",
  autocomplete: "", placeholder: "", ariaLabel: "", nearbyText: "", value: ""
}));

export const uploads: DetectedUploadField[] = [{
  index: 4, name: "Resume", id: "resume", labelText: "Resume", accept: ".pdf", ariaLabel: "", nearbyText: ""
}];
