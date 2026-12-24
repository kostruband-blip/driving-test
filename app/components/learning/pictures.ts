import type { Question } from "@/domain/content/schema";

export const pictureUrl = (image: Pick<Question["images"][number], "src">) => `${import.meta.env.BASE_URL}${image.src}`;
