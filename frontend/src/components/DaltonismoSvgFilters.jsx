const FILTROS_DALTONISMO = [
  {
    id: 'solon-cb-protanopia',
    values: '0.152286 1.052583 -0.204868 0 0  0.114503 0.786281 0.099216 0 0  -0.003882 -0.048116 1.051998 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-protanomalia',
    values: '0.458064 0.679578 -0.137642 0 0  0.092785 0.846313 0.060902 0 0  -0.007494 -0.016807 1.024301 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-deuteranopia',
    values: '0.367322 0.860646 -0.227968 0 0  0.280085 0.672501 0.047413 0 0  -0.011820 0.042940 0.968881 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-deuteranomalia',
    values: '0.547494 0.607765 -0.155259 0 0  0.181692 0.781742 0.036566 0 0  -0.010410 0.027275 0.983136 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-tritanopia',
    values: '1.255528 -0.076749 -0.178779 0 0  -0.078411 0.930809 0.147602 0 0  0.004733 0.691367 0.303900 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-tritanomalia',
    values: '1.017277 0.027029 -0.044306 0 0  -0.006113 0.958479 0.047634 0 0  0.006379 0.248708 0.744913 0 0  0 0 0 1 0',
  },
  {
    id: 'solon-cb-acromatopsia',
    values: '0.299000 0.587000 0.114000 0 0  0.299000 0.587000 0.114000 0 0  0.299000 0.587000 0.114000 0 0  0 0 0 1 0',
  },
];

export default function DaltonismoSvgFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        {FILTROS_DALTONISMO.map((filtro) => (
          <filter id={filtro.id} key={filtro.id}>
            <feColorMatrix
              type="matrix"
              colorInterpolationFilters="sRGB"
              values={filtro.values}
            />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
