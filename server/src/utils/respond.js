export const ok = (res, data, meta) =>
  res.status(200).json({ success: true, data, ...(meta && { meta }) });

export const created = (res, data) => res.status(201).json({ success: true, data });

export const paginate = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
