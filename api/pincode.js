module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  const pin = String(req.query?.pin || "").trim();
  if (!/^[1-9]\d{5}$/.test(pin)) {
    return res.status(400).json({ success: false, message: "Enter a valid 6-digit Indian PIN code." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    if (!response.ok) {
      return res.status(502).json({ success: false, message: "Postal directory is temporarily unavailable." });
    }
    const payload = await response.json();
    const record = Array.isArray(payload) ? payload[0] : null;
    const offices = Array.isArray(record?.PostOffice) ? record.PostOffice : [];
    if (record?.Status !== "Success" || offices.length === 0) {
      return res.status(404).json({ success: false, message: "PIN code not found. Please check or enter the location manually." });
    }

    // Multiple post offices can share a PIN. District and State are common location fields.
    const office = offices.find(item => item?.District && item?.State) || offices[0];
    const data = {
      pin,
      city: office.District || office.Division || office.Name || "",
      district: office.District || "",
      state: office.State || "",
      division: office.Division || "",
      region: office.Region || "",
      country: "India",
      postOfficeCount: offices.length
    };
    if (!data.state || !data.city) {
      return res.status(502).json({ success: false, message: "Location details are incomplete for this PIN code." });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    const message = error.name === "AbortError"
      ? "Postal directory request timed out. Please try again."
      : "Location lookup is temporarily unavailable. You can enter the location manually.";
    return res.status(502).json({ success: false, message });
  } finally {
    clearTimeout(timeout);
  }
};
