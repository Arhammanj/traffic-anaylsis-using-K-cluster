import Papa from 'papaparse';

export function parseCSV(fileOrUrl: File | string): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const config = {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results: any) => {
        resolve(results.data);
      },
      error: (error: any) => {
        reject(error);
      },
    };

    if (typeof fileOrUrl === 'string') {
      // It's a URL
      Papa.parse(fileOrUrl, {
        download: true,
        ...config,
      });
    } else {
      // It's a File object
      Papa.parse(fileOrUrl, config);
    }
  });
}

// Convert JSON back to CSV for export
export function exportToCSV(data: any[], filename = 'traffic_data_clustered.csv') {
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
