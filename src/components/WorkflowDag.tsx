import React, {Fragment, memo, useMemo} from 'react';
import BrowserOnly from '@docusaurus/BrowserOnly';
import Link from '@docusaurus/Link';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export interface WorkflowDagPortValue {
  id?: string;
  name?: string;
  label?: string;
  display_name?: string;
  type?: string;
  format?: string;
  role?: string;
  [key: string]: any;
}

export interface WorkflowDagNodeDefinition {
  node_id?: string;
  id?: string;
  script_id?: string;
  name?: string;
  label?: string;
  node_type?: string;
  component_type?: string;
  position?: {x?: number; y?: number};
  inputs?:
    | Record<string, WorkflowDagPortValue>
    | WorkflowDagPortValue[]
    | string[];
  outputs?:
    | Record<string, WorkflowDagPortValue>
    | WorkflowDagPortValue[]
    | string[];
  is_workflow_input?: boolean;
  [key: string]: any;
}

export interface WorkflowDagEdgeDefinition {
  id?: string;
  source?: string;
  target?: string;
  sourceHandle?: string;
  targetHandle?: string;
  [key: string]: any;
}

export interface WorkflowDagDefinition {
  nodes?: WorkflowDagNodeDefinition[];
  edges?: WorkflowDagEdgeDefinition[];
  inputs?: any[];
}

export interface WorkflowScriptMeta {
  name?: string;
  script_type?: string;
  /** Internal docs page for the script, e.g. /workflows/<id>/script/<scriptId> */
  href?: string;
}

interface WorkflowDagProps {
  dag?: WorkflowDagDefinition | null;
  scripts?: Record<string, WorkflowScriptMeta>;
  /** Highlight the node matching this script id (used on script doc pages). */
  activeScriptId?: string;
  height?: number | string;
  title?: string;
}

interface DagPort {
  id: string;
  display_name: string;
  type?: string;
  format?: string;
  role?: string;
}

const PORT_ROW_HEIGHT = 22;
const PORT_BASE_TOP = 12;
const NODE_MIN_WIDTH = 240;
const INPUT_NODE_COLOR = '#5B8FF9';

const COMPONENT_COLORS = [
  '#1D39C4',
  '#08979C',
  '#722ED1',
  '#13A8A8',
  '#52C41A',
  '#D48806',
  '#C41D7F',
  '#D4380D',
];

const ioColorByKind: Record<string, string> = {
  fastq: '#5B8FF9',
  fasta: '#5B8FF9',
  file: '#5B8FF9',
  bam: '#36CFC9',
  gff: '#9254DE',
  gbk: '#9254DE',
  vcf: '#9254DE',
  matrix: '#73D13D',
  report: '#FAAD14',
  default: '#8C8C8C',
};

function stableColor(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return COMPONENT_COLORS[hash % COMPONENT_COLORS.length];
}

function inferPortColor(port: any): string {
  const kind = String(port?.type || port?.format || port?.role || '').toLowerCase();
  if (kind && ioColorByKind[kind]) {
    return ioColorByKind[kind];
  }
  const name = String(port?.id || port?.name || '').toLowerCase();
  if (
    name.includes('faa')
    || name.includes('fna')
    || name.includes('fasta')
    || name.includes('genome')
    || name.includes('fastq')
  ) {
    return ioColorByKind.fastq;
  }
  if (name.includes('gbk') || name.includes('gff')) {
    return ioColorByKind.gbk;
  }
  if (name.includes('bam')) {
    return ioColorByKind.bam;
  }
  if (name.includes('vcf')) {
    return ioColorByKind.vcf;
  }
  return ioColorByKind.default;
}

function formatPortTitle(port: DagPort): string {
  const primary = port?.display_name || port?.id || 'port';
  const dataType = port?.type || port?.format || port?.role || '';
  return dataType ? `${primary} (${dataType})` : primary;
}

function toPortList(value: any): DagPort[] {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => {
      const raw = typeof item === 'string' ? {id: item} : item || {};
      const id = String(raw.id ?? raw.name ?? raw.port_name ?? `port_${index}`);
      const display = raw.display_name || raw.label || raw.name || raw.port_name || id;
      return {...raw, id, display_name: String(display)};
    });
  }
  if (typeof value === 'object') {
    return Object.entries(value).map(([key, item]: [string, any]) => {
      const raw = item && typeof item === 'object' ? item : {};
      const display = raw.display_name || raw.label || raw.name || key;
      return {...raw, id: key, display_name: String(display)};
    });
  }
  return [];
}

function mergePorts(explicitPorts: DagPort[], handles: string[]): DagPort[] {
  const result = [...explicitPorts];
  const seen = new Set(result.map((port) => port.id));
  for (const handle of handles) {
    if (!seen.has(handle)) {
      result.push({id: handle, display_name: handle});
      seen.add(handle);
    }
  }
  return result;
}

function addHandle(
  map: Map<string, Set<string>>,
  nodeId: string,
  handle: string,
) {
  if (!map.has(nodeId)) {
    map.set(nodeId, new Set());
  }
  map.get(nodeId)?.add(handle);
}

function buildFlowGraph(
  dag: WorkflowDagDefinition | undefined,
  scripts: Record<string, WorkflowScriptMeta> | undefined,
  activeScriptId?: string,
) {
  const rawNodes = Array.isArray(dag?.nodes) ? dag.nodes : [];
  const rawEdges = Array.isArray(dag?.edges) ? dag.edges : [];

  const nodeIds = new Set(
    rawNodes.map((node, index) =>
      String(node.node_id ?? node.id ?? `node_${index}`),
    ),
  );

  const incomingHandles = new Map<string, Set<string>>();
  const outgoingHandles = new Map<string, Set<string>>();

  const normalizedEdges = rawEdges
    .map((edge, index) => {
      const source = String(edge.source ?? '');
      const target = String(edge.target ?? '');
      const sourceHandle =
        edge.sourceHandle !== undefined
        && edge.sourceHandle !== null
        && edge.sourceHandle !== ''
          ? String(edge.sourceHandle)
          : '__out';
      const targetHandle =
        edge.targetHandle !== undefined
        && edge.targetHandle !== null
        && edge.targetHandle !== ''
          ? String(edge.targetHandle)
          : '__in';
      return {
        id: edge.id
          ? String(edge.id)
          : `dag-edge-${index}-${source}-${sourceHandle}-${target}-${targetHandle}`,
        source,
        target,
        sourceHandle,
        targetHandle,
      };
    })
    .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target));

  for (const edge of normalizedEdges) {
    addHandle(outgoingHandles, edge.source, edge.sourceHandle);
    addHandle(incomingHandles, edge.target, edge.targetHandle);
  }

  const flowNodes: Node[] = rawNodes.map((node, index) => {
    const id = String(node.node_id ?? node.id ?? `node_${index}`);
    const script = node.script_id ? scripts?.[String(node.script_id)] : undefined;
    const label = String(
      node.name || node.label || script?.name || node.node_id || `node_${index + 1}`,
    );
    const subLabel =
      node.node_id && String(node.node_id) !== label ? String(node.node_id) : '';
    const isInput =
      node.node_type === 'input'
      || node.component_type === 'input'
      || !!node.is_workflow_input;
    const color = isInput
      ? INPUT_NODE_COLOR
      : stableColor(String(node.script_id || id));

    const explicitInputs = toPortList(node.inputs);
    const explicitOutputs = toPortList(node.outputs);
    const inputs = mergePorts(explicitInputs, [
      ...(incomingHandles.get(id) || []),
    ]);
    const outputs = mergePorts(explicitOutputs, [
      ...(outgoingHandles.get(id) || []),
    ]);

    const link = node.script_id
      ? scripts?.[String(node.script_id)]?.href
      : undefined;
    const active =
      !!activeScriptId
      && !!node.script_id
      && String(node.script_id) === String(activeScriptId);

    const position = {
      x:
        typeof node.position?.x === 'number'
          ? node.position.x
          : (index % 4) * 320,
      y:
        typeof node.position?.y === 'number'
          ? node.position.y
          : Math.floor(index / 4) * 180,
    };

    return {
      id,
      type: 'workflowDag',
      position,
      data: {
        label,
        subLabel,
        componentType: String(
          script?.script_type || node.node_type || node.component_type || 'script',
        ),
        color,
        inputs,
        outputs,
        link,
        active,
      },
    };
  });

  const flowEdges: Edge[] = normalizedEdges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle,
    targetHandle: edge.targetHandle,
    type: 'default',
    style: {strokeWidth: 1.6},
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 16,
      height: 16,
      color: 'var(--ifm-color-emphasis-500)',
    },
  }));

  return {nodes: flowNodes, edges: flowEdges};
}

const WorkflowDagNode = memo(({data}: any) => {
  const inputs = data.inputs || [];
  const outputs = data.outputs || [];
  const accentColor = data.color || 'var(--ifm-color-primary)';
  const portAreaHeight =
    Math.max(inputs.length, outputs.length, 1) * PORT_ROW_HEIGHT + 4;
  const portTop = (index: number) => PORT_BASE_TOP + index * PORT_ROW_HEIGHT;
  const subTextColor = 'var(--ifm-color-emphasis-600)';

  const card = (
    <div
      className={`workflow-dag-node-card${data.link ? ' is-clickable' : ''}${
        data.active ? ' is-active' : ''
      }`}
      style={{
        background: 'var(--ifm-card-background-color)',
        color: 'var(--ifm-font-color-base)',
        padding: '10px 10px 8px',
        borderRadius: 10,
        minWidth: NODE_MIN_WIDTH,
        maxWidth: 300,
        position: 'relative',
        border: `1px solid ${
          data.active
            ? 'var(--ifm-color-primary)'
            : 'var(--ifm-color-emphasis-300)'
        }`,
        boxShadow: data.active
          ? `0 0 0 2px var(--ifm-color-primary), inset 3px 0 0 0 ${accentColor}`
          : `0 1px 3px rgba(0, 0, 0, 0.08), inset 3px 0 0 0 ${accentColor}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 6,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontWeight: 700,
            fontSize: 13,
            lineHeight: 1.3,
            minWidth: 0,
          }}
          title={data.label}
        >
          <span
            style={{
              width: 8,
              height: 8,
              minWidth: 8,
              borderRadius: '50%',
              background: accentColor,
            }}
          />
          <span
            style={{
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {data.label}
          </span>
        </div>
        <span
          style={{
            flexShrink: 0,
            padding: '1px 6px',
            borderRadius: 999,
            border: '1px solid var(--ifm-color-emphasis-300)',
            background: 'var(--ifm-color-emphasis-100)',
            color: subTextColor,
            fontSize: 10,
            textTransform: 'uppercase',
          }}
        >
          {data.componentType}
        </span>
      </div>

      {data.subLabel ? (
        <div
          style={{
            fontSize: 11,
            color: subTextColor,
            marginBottom: 6,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={data.subLabel}
        >
          {data.subLabel}
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          marginBottom: 8,
        }}
      >
        <span
          style={{
            padding: '1px 6px',
            borderRadius: 999,
            border: '1px solid var(--ifm-color-emphasis-300)',
            fontSize: 10,
            color: subTextColor,
          }}
        >
          IN {inputs.length}
        </span>
        <span
          style={{
            padding: '1px 6px',
            borderRadius: 999,
            border: '1px solid var(--ifm-color-emphasis-300)',
            fontSize: 10,
            color: subTextColor,
          }}
        >
          OUT {outputs.length}
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          minHeight: portAreaHeight,
          padding: '2px 0',
        }}
      >
        {inputs.map((input: any, index: number) => {
          const top = portTop(index);
          const portColor = inferPortColor(input);
          return (
            <Fragment key={input.id || `${index}-in`}>
              <Handle
                type="target"
                position={Position.Left}
                id={input.id}
                isConnectable={false}
                style={{
                  top,
                  left: -8,
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  border: '2px solid var(--ifm-card-background-color)',
                  background: portColor,
                }}
              />
              <div
                title={formatPortTitle(input)}
                style={{
                  position: 'absolute',
                  top: top - 9,
                  left: 12,
                  maxWidth: 100,
                  fontSize: 11,
                  lineHeight: '18px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  color: subTextColor,
                }}
              >
                {input.display_name || input.id}
              </div>
            </Fragment>
          );
        })}

        {outputs.map((output: any, index: number) => {
          const top = portTop(index);
          const portColor = inferPortColor(output);
          return (
            <Fragment key={output.id || `${index}-out`}>
              <Handle
                type="source"
                position={Position.Right}
                id={output.id}
                isConnectable={false}
                style={{
                  top,
                  right: -8,
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  border: '2px solid var(--ifm-card-background-color)',
                  background: portColor,
                }}
              />
              <div
                title={formatPortTitle(output)}
                style={{
                  position: 'absolute',
                  top: top - 9,
                  right: 12,
                  maxWidth: 100,
                  fontSize: 11,
                  lineHeight: '18px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  textAlign: 'right',
                  color: subTextColor,
                }}
              >
                {output.display_name || output.id}
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );

  if (!data.link) {
    return card;
  }

  return (
    <Link
      to={data.link}
      className="workflow-dag-node-link nodrag"
      title={`${data.label} - 查看脚本详情`}
      style={{
        display: 'block',
        color: 'inherit',
        textDecoration: 'none',
        cursor: 'pointer',
        pointerEvents: 'auto',
      }}
    >
      {card}
    </Link>
  );
});

const nodeTypes = {workflowDag: WorkflowDagNode} as any;

function WorkflowDagInner({
  dag,
  scripts,
  activeScriptId,
  height = 'clamp(300px, 46vh, 520px)',
  title = '工作流 DAG',
}: WorkflowDagProps) {
  const {nodes, edges} = useMemo(
    () => buildFlowGraph(dag || undefined, scripts, activeScriptId),
    [dag, scripts, activeScriptId],
  );

  if (nodes.length === 0) {
    return null;
  }

  return (
    <div className="workflow-dag">
      <div className="workflow-dag-header">
        <span className="workflow-dag-title">{title}</span>
        <span className="workflow-dag-meta">
          {nodes.length} 节点 · {edges.length} 条连线
        </span>
      </div>
      <div className="workflow-dag-canvas" style={{height}}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesReconnectable={false}
          elementsSelectable={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{padding: 0.2}}
        >
          <Controls position="bottom-left" showInteractive={false} />
          <Background gap={12} size={1} />
        </ReactFlow>
      </div>
    </div>
  );
}

export default function WorkflowDag(props: WorkflowDagProps) {
  if (!props.dag || (props.dag.nodes?.length ?? 0) === 0) {
    return null;
  }

  return (
    <BrowserOnly
      fallback={
        <div
          className="workflow-dag workflow-dag-fallback"
          style={{height: props.height || 'clamp(300px, 46vh, 520px)'}}
        />
      }
    >
      {() => <WorkflowDagInner {...props} />}
    </BrowserOnly>
  );
}
