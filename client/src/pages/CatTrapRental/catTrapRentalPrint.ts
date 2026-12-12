
import { api } from '../../api/api';
import printStyles from './catTrapRental.css?inline';

export interface CatTrapRentalPrintOrganization {
  name?: string | null;
  physical_address?: string | null;
  primary_contact_phone?: string | null;
}

export interface CatTrapRentalPrintRenter {
  first_name?: string | null;
  last_name?: string | null;
  address?: string | null;
  secondary_address?: string | null;
  city?: string | null;
  state?: string | null;
  zip_code?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface CatTrapRentalPrintOptions {
  title: string;
  contract: string;
  organization?: CatTrapRentalPrintOrganization | null;
  rentalDate?: string | null;
  expectedReturnDate?: string | null;
  renter?: CatTrapRentalPrintRenter | null;
  signaturePath?: string | null;
  signatureText?: string | null;
}

// ==========================================
// HELPERS
// ==========================================

const escapeHtml = (value: string) => {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

const formatDate = (value?: string | null): string => {
  if (!value) return '—';

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString();
};

const joinAddress = (
  city?: string | null,
  state?: string | null,
  zipCode?: string | null
): string => {
  return [city, state, zipCode]
    .filter(Boolean)
    .join(', ');
};

// ==========================================
// BUILD PRINT HTML
// ==========================================

export const buildCatTrapRentalPrintHtml = ({
  title,
  contract,
  organization,
  rentalDate,
  expectedReturnDate,
  renter,
  signaturePath,
  signatureText
}: CatTrapRentalPrintOptions): string => {
  const organizationName = organization?.name?.trim() || '';
  const organizationAddress = organization?.physical_address || '';
  const organizationPhone = organization?.primary_contact_phone || '';

  const renterName = [
    renter?.first_name,
    renter?.last_name
  ].filter(Boolean).join(' ') || '—';

  const renterAddress = [
    renter?.address,
    renter?.secondary_address,
    joinAddress(
      renter?.city,
      renter?.state,
      renter?.zip_code
    )
  ].filter(Boolean).join(', ') || '—';

  // ==========================================
  // SIGNATURE
  // ==========================================

  let signatureMarkup = '';

  if (signaturePath) {
    signatureMarkup = `
      <div class="signature">
        <img
          src="${escapeHtml(signaturePath)}"
          alt="Customer signature"
        />
      </div>
    `;
  } else if (signatureText) {
    signatureMarkup = `
      <div class="typed-signature">
        ${escapeHtml(signatureText)}
      </div>
    `;
  } else {
    signatureMarkup = `
      <p class="signature-missing">
        Signature image unavailable.
      </p>
    `;
  }

  // ==========================================
  // ORGANIZATION HEADER
  // ==========================================

  const organizationMarkup = `
    <div class="organization-header">
      ${
        organizationName
          ? `<div class="organization-name">${escapeHtml(organizationName)}</div>`
          : ''
      }

      ${
        organizationAddress
          ? `<div>${escapeHtml(organizationAddress)}</div>`
          : ''
      }

      ${
        organizationPhone
          ? `<div>${escapeHtml(organizationPhone)}</div>`
          : ''
      }
    </div>
  `;

  // ==========================================
  // RENTAL INFORMATION
  // ==========================================

  const rentalInformationMarkup = `
    <div class="rental-information">
      <div>
        <strong>Trap Received:</strong>
        ${escapeHtml(formatDate(rentalDate))}
      </div>

      <div>
        <strong>Trap Due:</strong>
        ${escapeHtml(formatDate(expectedReturnDate))}
      </div>

      <div class="loaned-to">
        <strong>Loaned to:</strong>
        <div>${escapeHtml(renterName)}</div>
        <div>${escapeHtml(renterAddress)}</div>
        <div>${escapeHtml(renter?.email || '—')}</div>
        <div>${escapeHtml(renter?.phone || '—')}</div>
      </div>
    </div>
  `;

  // ==========================================
  // FINAL DOCUMENT
  // ==========================================

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <meta charset="UTF-8" />

        <style>
          ${printStyles}

          body {
            background: #ffffff;
          }

          img {
            max-width: 100%;
          }
        </style>
      </head>

      <body>
        ${organizationMarkup}

        <h1>${escapeHtml(title)}</h1>

        <div class="contract">${escapeHtml(contract)}</div>

        ${rentalInformationMarkup}

        <div class="signature-section">
          <h2>Customer Signature</h2>
          ${signatureMarkup}
        </div>
      </body>
    </html>
  `;
};

// ==========================================
// OPEN GENERATED PDF IN NEW TAB
// ==========================================

export const openCatTrapRentalPdf = async (
  options: CatTrapRentalPrintOptions,
  pdfWindow?: Window
): Promise<void> => {
  const targetWindow = pdfWindow || window.open('', '_blank');

  if (!targetWindow) {
    throw new Error(
      'Your browser blocked the PDF window. Please allow pop-ups for ShelterHelper and try again.'
    );
  }

  try {
    const html = buildCatTrapRentalPrintHtml(options);

    const response = await api.post(
      '/cat-trap-rentals/pdf',
      { html },
      {
        responseType: 'blob'
      }
    );

    const pdfBlob = new Blob(
      [response.data],
      { type: 'application/pdf' }
    );

    const pdfUrl = URL.createObjectURL(pdfBlob);

    if (targetWindow.closed) {
      URL.revokeObjectURL(pdfUrl);
      throw new Error('The PDF window was closed before the document was ready.');
    }

    targetWindow.location.href = pdfUrl;

  } catch (error) {
    if (!targetWindow.closed) {
      targetWindow.close();
    }

    throw error;
  }
};
