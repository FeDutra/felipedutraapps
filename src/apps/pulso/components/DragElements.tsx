'use client';
import React from 'react';
import {DndContext,MouseSensor,TouchSensor,KeyboardSensor,useSensor,useSensors,useDroppable,closestCenter,pointerWithin,type DragEndEvent} from '@dnd-kit/core';
import {SortableContext,useSortable,verticalListSortingStrategy,sortableKeyboardCoordinates} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {GripVertical} from 'lucide-react';
export function DragElements({ids,onMove,children}:{ids:string[];onMove:(active:string,over:string)=>void;children:React.ReactNode}){
 const sensors=useSensors(useSensor(MouseSensor,{activationConstraint:{distance:6}}),useSensor(TouchSensor,{activationConstraint:{delay:220,tolerance:5}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 return <DndContext sensors={sensors} collisionDetection={args=>{const hits=pointerWithin(args);return hits.length?hits.sort((a,b)=>Number(String(a.id).startsWith('stage:'))-Number(String(b.id).startsWith('stage:'))):closestCenter(args)}} onDragEnd={(e:DragEndEvent)=>{if(e.over&&e.over.id!==e.active.id)onMove(String(e.active.id),String(e.over.id))}}><SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext></DndContext>;
}
export function DragElement({id,label,disabled,children}:{id:string;label:string;disabled?:boolean;children:React.ReactNode}){
 const {attributes,listeners,setNodeRef,transform,transition,isDragging}=useSortable({id,disabled});
 return <div ref={setNodeRef} data-drag-id={id} className="eixo-task-row flex items-center gap-2" style={{transform:CSS.Transform.toString(transform),transition,opacity:isDragging?.4:1}}><button type="button" className="pulso-drag-handle p-1" disabled={disabled} {...attributes} {...listeners} aria-label={'arrastar '+label}><GripVertical size={14}/></button>{children}</div>;
}
export function DropElements({id,children}:{id:string;children:React.ReactNode}){
 const {setNodeRef,isOver}=useDroppable({id});return <section ref={setNodeRef} data-drop-id={id} data-pulso-drop-active={isOver} className="min-w-[210px] min-h-40 flex-1">{children}</section>;
}
