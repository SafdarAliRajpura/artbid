export const formatRupees = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
