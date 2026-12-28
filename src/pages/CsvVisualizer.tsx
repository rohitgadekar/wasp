// src/pages/CsvVisualizer.tsx
import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Upload, Download, Copy, Table as TableIcon, Database, FileSpreadsheet, Sparkles } from 'lucide-react';
import Papa from 'papaparse';
import { useTitle } from '@/hooks/use-title';
import { cn } from '@/lib/utils';


const CsvVisualizer = () => {
  const [csvInput, setCsvInput] = useState('');
  const [data, setData] = useState<string[][]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const { toast } = useToast();
  useTitle('CSV Visualizer');

  const parseCsv = () => {
    if (!csvInput.trim()) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please paste CSV data first',
      });
      return;
    }

    Papa.parse(csvInput.trim(), {
      skipEmptyLines: true,
      trimHeaders: true,
      transform: (value: string) => value.trim(),

      complete: (result) => {
        const rows = result.data as string[][];

        if (rows.length === 0) return;

        // Determine the correct number of columns from the header row
        const headerRow = rows[0];
        const maxColumns = headerRow.length;

        // Clean rows: remove trailing empty cells caused by trailing commas
        const cleanRows = rows.map(row => {
          // If row is longer than headers, trim it
          // If shorter, pad with empty strings
          const normalized = row.slice(0, maxColumns);
          while (normalized.length < maxColumns) {
            normalized.push('');
          }
          return normalized;
        });

        const parsedHeaders = cleanRows[0];
        const parsedData = cleanRows.slice(1);

        setHeaders(parsedHeaders);
        setData(parsedData);
        toast({ title: 'CSV parsed successfully!' });
      },

      error: () => {
        toast({
          variant: 'destructive',
          title: 'Parsing error',
          description: 'Failed to parse CSV data',
        });
      },
    });
  };

  const handleCellChange = (rowIndex: number, colIndex: number, value: string) => {
    const newData = [...data];
    newData[rowIndex][colIndex] = value;
    setData(newData);
  };

  const exportCsv = () => {
    const csv = Papa.unparse([headers, ...data]);
    setCsvInput(csv);
    toast({ title: 'CSV updated in the input field!' });
  };

  const handleCopy = async () => {
    const csv = Papa.unparse([headers, ...data]);
    await navigator.clipboard.writeText(csv);
    toast({ title: 'CSV copied to clipboard!' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvInput(text);
      toast({ title: 'File uploaded successfully!' });
    };
    reader.readAsText(file);
  };

  return (
    <div className="relative min-h-screen">
      <div className="relative space-y-10 mx-auto py-8 sm:py-12 max-w-[1400px] z-10">
        <div className="text-center flex flex-col items-center justify-center space-y-3">
          <div className="luxury-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
            CSV Visualizer
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
            Tabular <span className="font-serif italic font-medium text-[#8A6A3A]">Inspector</span>
          </h1>
          <p className="text-sm text-[#575049] max-w-xl">
            Parse, inspect, and edit structured CSV payloads in a clean grid.
          </p>
        </div>

        <div className="grid gap-8">
          {data.length > 0 && (
            <Card className="luxury-card overflow-hidden animate-in fade-in duration-300">
              <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[#181512]">Structural Preview</h2>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Badge variant="success" className="text-[10px] uppercase tracking-wider">{data.length} Records</Badge>
                      <Badge variant="brass" className="text-[10px] uppercase tracking-wider">{headers.length} Columns</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Button variant="outline" onClick={handleCopy} className="rounded-xl px-4 h-10 text-xs font-semibold uppercase tracking-[0.12em]">
                      <Copy className="mr-2 h-3.5 w-3.5 text-[#B08D57]" />Copy CSV
                    </Button>
                    <Button onClick={exportCsv} className="rounded-xl px-5 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.12em]">
                      <Download className="mr-2 h-3.5 w-3.5 text-[#DFC9A6]" />Sync to Input
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 sm:p-8">
                <div className="rounded-xl border border-[#E6DFD3] overflow-hidden">
                  <div className="overflow-auto max-h-[560px] custom-scrollbar">
                    <Table className="border-collapse">
                      <TableHeader className="sticky top-0 z-20 bg-[#F5F2EB]">
                        <TableRow className="border-b border-[#E6DFD3] h-11">
                          {headers.map((header, index) => (
                            <TableHead key={index} className="font-bold uppercase tracking-[0.14em] text-[10px] px-5 min-w-[180px] border-r border-[#E6DFD3] text-[#8A6A3A]">
                              {header || '(EMPTY)'}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.map((row, rowIndex) => (
                          <TableRow key={rowIndex} className="border-b border-[#E6DFD3]/60 hover:bg-[#F5F2EB]/50">
                            {row.map((cell, colIndex) => (
                              <TableCell key={colIndex} className="p-0 border-r border-[#E6DFD3]/60">
                                <input
                                  value={cell}
                                  onChange={(e) => handleCellChange(rowIndex, colIndex, e.target.value)}
                                  className="w-full h-10 border-0 bg-transparent outline-none focus:bg-[#F5EFE4]/50 px-5 font-mono text-xs text-[#181512] transition-colors"
                                />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="luxury-card overflow-hidden">
            <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3]">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-[#181512]">Data Source</h2>
                  <p className="text-xs text-[#8E857B] mt-0.5">Paste raw CSV or upload a local file</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label htmlFor="csv-upload" className="cursor-pointer">
                    <input id="csv-upload" type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                    <div className="rounded-xl px-4 h-10 flex items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] border border-[#E6DFD3] bg-[#FDFCFA] text-[#181512] hover:bg-[#F5F1E9] hover:border-[#B08D57]/50 transition-all">
                      <Upload className="mr-2 h-3.5 w-3.5 text-[#B08D57]" />Upload Dataset
                    </div>
                  </label>
                  <Button onClick={parseCsv} className="rounded-xl px-6 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.12em]">
                    Parse CSV
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 sm:p-8">
              <Textarea
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                placeholder="Paste raw CSV content here..."
                className="min-h-[220px] p-5 font-mono text-sm rounded-xl luxury-input bg-[#F5F2EB]/40"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default CsvVisualizer;