"""Chronological model selection and held-out evaluation, with a capacity baseline."""
from pathlib import Path
import argparse
import json
import hashlib
import sys
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from training.simulate import FEATURES

ROOT=Path(__file__).resolve().parents[1]
def baseline(frame):
    count=np.maximum(1,frame['active_counters'].to_numpy())
    return np.ceil((frame['ahead'].to_numpy()+frame['busy_counters'].to_numpy()*.5)/count*frame['average_minutes'].to_numpy())

def metrics(actual,predicted):
    return {'mae':float(mean_absolute_error(actual,predicted)),'rmse':float(np.sqrt(mean_squared_error(actual,predicted))),'r2':float(r2_score(actual,predicted))}

def train(path=None, output=None):
    data_path=Path(path or ROOT/'data/processed/synthetic.csv')
    data=pd.read_csv(data_path)
    for key in ['joined_at','called_at']:
        data[key]=pd.to_datetime(data[key],utc=True,format='mixed')
    data=data.sort_values('joined_at')
    data=data[data.active_counters>0]
    if len(data)<200:
        raise ValueError('At least 200 chronological called observations are required.')
    train_end=data.iloc[int(len(data)*.7)]['joined_at'];test_start=data.iloc[int(len(data)*.85)]['joined_at']
    train_set=data[(data.joined_at<train_end)&(data.called_at<train_end)]
    validation=data[(data.joined_at>=train_end)&(data.joined_at<test_start)&(data.called_at<test_start)]
    test_set=data[data.joined_at>=test_start]
    numeric=[x for x in FEATURES if x!='service']
    candidates={'linear_regression':LinearRegression(),'random_forest':RandomForestRegressor(n_estimators=100,max_depth=12,min_samples_leaf=5,random_state=42,n_jobs=2),'gradient_boosting':GradientBoostingRegressor(n_estimators=120,max_depth=3,learning_rate=.06,random_state=42)}
    results={'capacity_baseline':{'validation':metrics(validation.wait_minutes,baseline(validation)),'test':metrics(test_set.wait_minutes,baseline(test_set))}}
    pipelines={}
    for name,model in candidates.items():
        preprocessing=ColumnTransformer([('service',OneHotEncoder(handle_unknown='ignore',sparse_output=False),['service']),('numeric','passthrough',numeric)])
        pipeline=Pipeline([('features',preprocessing),('model',model)])
        pipeline.fit(train_set[FEATURES],train_set.wait_minutes)
        results[name]={'validation':metrics(validation.wait_minutes,np.maximum(0,pipeline.predict(validation[FEATURES]))),'test':metrics(test_set.wait_minutes,np.maximum(0,pipeline.predict(test_set[FEATURES])))}
        pipelines[name]=pipeline
    selected=min(results,key=lambda name:results[name]['validation']['mae'])
    eligible=selected!='capacity_baseline' and results[selected]['test']['mae']<=results['capacity_baseline']['test']['mae']
    source=str(data.source.iloc[0]) if 'source' in data else 'unknown'
    metadata={'version':'queueflow-'+hashlib.sha256(data_path.read_bytes()).hexdigest()[:12],'source':source,'selected':selected,'eligible':eligible,'operationally_validated':False,'features':FEATURES,'rows':{'train':len(train_set),'validation':len(validation),'test':len(test_set)},'boundaries':{'validation_start':str(train_end),'test_start':str(test_start)},'metrics':results,'note':'Synthetic experiment only. Never an operational accuracy claim.'}
    destination=Path(output or ROOT/'models');destination.mkdir(parents=True,exist_ok=True)
    if eligible:
        joblib.dump(pipelines[selected],destination/'wait-time.joblib')
    (destination/'metadata.json').write_text(json.dumps(metadata,indent=2))
    report=ROOT.parent.parent/'docs/machine-learning/evaluation.json';
    if output is None and report.parent.exists():report.write_text(json.dumps(metadata,indent=2))
    print(json.dumps({'selected':selected,'source':source,'eligible':eligible,'test':results[selected]['test'],'baseline_test':results['capacity_baseline']['test']},indent=2))
    return metadata

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--data');parser.add_argument('--output');args=parser.parse_args();train(args.data,args.output)
