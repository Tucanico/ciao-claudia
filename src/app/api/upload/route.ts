import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { GALLERY_FOLDER, parseJpegDataUrl } from "@/lib/gallery";

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function GET() {
  return NextResponse.json({ message: "Upload API is working" });
}

export async function POST(request: NextRequest) {
  try {
    // Check if Cloudinary is configured
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      console.error("Cloudinary environment variables not configured");
      return NextResponse.json(
        { error: "Cloudinary not configured" },
        { status: 500 }
      );
    }

    const { imageData } = await request.json();

    const image = parseJpegDataUrl(imageData);
    if (!image) {
      return NextResponse.json(
        { error: "A JPEG image of at most 4 MB is required" },
        { status: 400 }
      );
    }

    console.log("Attempting to upload image to Cloudinary...");

    // Upload image to Cloudinary
    const result = await cloudinary.uploader.upload(image, {
      folder: GALLERY_FOLDER,
      resource_type: "image",
      quality: "auto",
      fetch_format: "auto",
    });

    console.log("Image uploaded to Cloudinary:", result.public_id);

    return NextResponse.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
    });
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return NextResponse.json(
      {
        error: `Failed to upload image: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  }
}
